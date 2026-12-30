import { preferences } from './ports'
import { characterBasicCacheKey, STORAGE_KEYS } from './keys'
import { NO_SPLIT_VALUES, SPLIT_COLUMN_NAMES } from './boss-periods'
import { getCachedCharacterBasic } from './character-basic-cache'
import { addMissingCharacterProfile, type CharacterProfileSnapshot } from './character-profiles'
import { withServerSyncPaused, type ServerSyncTable } from './server-sync-queue'
import { getBossProfitDb } from './sqlite/db'
import { recomputeSkipStatements } from './sqlite/enhancement-tables'
import { RECOMPUTE_REQUESTS } from '../lib/enhancement/recompute-requests'

// 데이터 삭제. 사용자가 고른 그룹이 목록으로 든 키와 표만 지운다. 목록에 없는 것은 어떤 선택에서도 남는다.
// 화면에 적지 않은 것을 함께 지우면 사용자가 모르는 것을 잃는다. 새 키 · 새 표는 그룹 목록에 더해야만 지워진다.
export type CacheDataGroupId = 'manual' | 'boss' | 'cashbook' | 'enhancement' | 'cache'

export type CacheDataSelection = Record<CacheDataGroupId, boolean>

/** 수동 선택 항목의 키. 캐릭터 · 월드 · 계정마다 붙는 것은 접두사로 적는다. */
const MANUAL_KEY_PREFIXES = ['manualTrackedContent:', 'worldSharedProgress:', 'accountSharedProgress:']
const MANUAL_KEYS = new Set<string>([
  STORAGE_KEYS.lastHunts,
  STORAGE_KEYS.typedMesoRates,
  STORAGE_KEYS.hexaStorageChecks,
  STORAGE_KEYS.lastHuntSelection,
  STORAGE_KEYS.lastHuntToggles,
  STORAGE_KEYS.lastPointRate,
  STORAGE_KEYS.lastBossIncomeTransfers,
  STORAGE_KEYS.lastEpicDungeonRewards,
])

function isManualKey(key: string): boolean {
  return MANUAL_KEYS.has(key) || MANUAL_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
}

/** 조회 캐시의 키. 표는 `query_cache` 다. `scheduleProbe:*` 는 13일 창이 읽는 원장이라 들지 않는다. */
const CACHE_KEY_PREFIXES = ['schedulerCache:', 'characterBasicCache:', 'mesoRateCache:']

function isCacheKey(key: string): boolean {
  return key === STORAGE_KEYS.eventWorldNames || CACHE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
}

// 품목 · 사냥 입력 · 보관에서 가져온 조각은 기록의 자식이라 기록과 함께 지워야 고아가 안 생긴다. 강화 레벨 기억은
// 기록에서 나온 값이라 기록만 지우고 남기면 다음 기록의 강화 전 칸이 지운 기록의 레벨로 선다.
// 인벤토리에 넣은 아이템은 남은 개수를 가계부 판매에서 센다. 가계부만 지우면 판 아이템이 다시 서고, 인벤토리만 지우면 판
// 기록이 가리키는 줄이 사라진다. 판 품목이 그 줄을 가리키므로 품목 뒤에 지운다.
const CASHBOOK_TABLES = [
  'cashbook_entries',
  'cashbook_entry_items',
  'cashbook_entry_hunt_inputs',
  'cashbook_entry_transfer_inputs',
  'cashbook_entry_exchange_inputs',
  'cashbook_entry_fragment_uses',
  'cashbook_entry_hunt_cores',
  'inventory_items',
  'remembered_levels',
]

// 확인 기록만 남으면 그 날짜를 다시 부르지 않아 합계가 빈 채로 굳는다. 함께 지워야 다시 받는다. 그날 이름 · 처음 값이 온 날은
// 줄을 캐릭터에 붙이려고 넥슨에서 받은 값이라 다시 받으면 다시 찬다.
const ENHANCEMENT_TABLES = [
  'enhancement_totals',
  'enhancement_history_checks',
  'enhancement_recomputes',
  'enhancement_refetches',
  'character_dated_names',
  'character_first_days',
]

/** 분배를 고르지 않은 칸 다섯을 적는 SET 절. 수수료는 등급을 따르는 것으로 둔다. */
const NO_SPLIT = SPLIT_COLUMN_NAMES.map((column, index) => `${column} = ${NO_SPLIT_VALUES[index] ?? 'NULL'}`).join(', ')

// 수익 건 표는 처치(보스 처치 · 드롭 그룹)와 그 기간 값(수동 선택 그룹)이 한 줄에 섞여 있어 줄 단위로 지운다. 드롭이 수익
// 건의 자식이라 표를 통째로 지우면 외래키를 따라 다른 그룹까지 사라진다.

/** 처치와 드롭. 그 기간 값이 없는 수익 건은 함께 지운다. */
const CLEARED_BOSS_ENTRIES = 'clear_recorded_by IS NOT NULL OR split_type IS NULL'
const CLEAR_BOSS_RECORDS = ['DELETE FROM boss_drops', `DELETE FROM boss_profit_entries WHERE ${CLEARED_BOSS_ENTRIES}`]

/** 파티 분배 설정과 그 기간 값. 드롭이 남은 수익 건은 줄을 남기고 분배 칸만 비운다. */
const SPLIT_ONLY_BOSS_ENTRIES =
  'clear_recorded_by IS NULL AND NOT EXISTS (SELECT 1 FROM boss_drops WHERE profit_entry_id = boss_profit_entries.id)'
const CLEAR_BOSS_SPLITS = [
  'DELETE FROM boss_split_settings',
  `DELETE FROM boss_profit_entries WHERE ${SPLIT_ONLY_BOSS_ENTRIES}`,
  `UPDATE boss_profit_entries SET ${NO_SPLIT} WHERE clear_recorded_by IS NULL`,
]

/** 그 서버 표의 대기 줄을 모두 지우는 문장. 서버가 그 묶음을 이미 지웠다. */
function dropQueued(tables: readonly ServerSyncTable[]): string {
  return `DELETE FROM server_sync_queue WHERE record_type IN (${tables.map((table) => `'${table}'`).join(', ')})`
}

/**
 * 이번에 지우는 수익 건의 대기 줄을 지우는 문장. 지우기 전에 돈다. 전에 지운 수익 건의 지우기는 남긴다. 이번에 서버가 지우지 않는
 * 줄일 수 있어 버리면 서버에 남는다.
 */
function dropQueuedEntries(where: string): string {
  return `DELETE FROM server_sync_queue WHERE record_type = 'bossProfitEntries' AND record_id IN (SELECT id FROM boss_profit_entries WHERE ${where})`
}

/**
 * 고른 그룹을 지우는 문장. 그룹마다 그 기록의 대기 줄을 먼저 지운다. 아직 못 올린 줄은 사용자가 지우기로 고른 기록이다. 고르지 않은
 * 그룹의 대기 줄은 아직 못 올린 기록이라 남긴다.
 */
function statementsFor(selection: CacheDataSelection): string[] {
  return [
    ...(selection.cashbook
      ? [dropQueued(['cashbookEntries', 'inventoryItems', 'rememberedLevels']), ...CASHBOOK_TABLES.map((table) => `DELETE FROM ${table}`)]
      : []),
    ...(selection.enhancement
      ? [
          dropQueued(['enhancementTotals', 'enhancementSettledDays']),
          ...ENHANCEMENT_TABLES.map((table) => `DELETE FROM ${table}`),
          // 지운 날은 지금 코드로 다시 받으므로 그때 번들에 든 다시 매기기 요청이 고칠 것이 없다.
          ...recomputeSkipStatements(RECOMPUTE_REQUESTS.map((request) => request.id), new Date().toISOString()),
        ]
      : []),
    ...(selection.boss ? [dropQueued(['bossDrops']), dropQueuedEntries(CLEARED_BOSS_ENTRIES), ...CLEAR_BOSS_RECORDS] : []),
    ...(selection.manual
      ? [
          dropQueued(['bossSplitSettings', 'manualTrackedItems', 'sharedContentProgress']),
          dropQueuedEntries(SPLIT_ONLY_BOSS_ENTRIES),
          ...CLEAR_BOSS_SPLITS,
        ]
      : []),
    ...(selection.cache ? ['DELETE FROM query_cache'] : []),
  ]
}

/**
 * `characterBasicCache:*` 의 프로필. 표에 없는 캐릭터는 이 키가 이름이 남은 마지막 자리일 수 있어, 그대로 지우면 기록에서
 * 그 캐릭터의 줄이 사라진다. `updatedAt` 은 캐시가 적어 둔 시각이다.
 */
async function legacyProfilesOf(keys: readonly string[]): Promise<CharacterProfileSnapshot[]> {
  const prefix = characterBasicCacheKey('')
  const ocids = keys.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length))
  const entries = await Promise.all(ocids.map(async (ocid) => ({ ocid, entry: await getCachedCharacterBasic(ocid) })))
  return entries.flatMap(({ ocid, entry }) =>
    entry === null || entry.profile.name === '' || entry.profile.imageUrl === null
      ? []
      : [
          {
            ocid,
            name: entry.profile.name,
            imageUrl: entry.profile.imageUrl,
            world: entry.profile.world ?? null,
            worldKey: entry.profile.worldKey ?? null,
            level: entry.profile.level,
            jobClass: entry.profile.jobClass ?? null,
            updatedAt: entry.cachedAt,
          },
        ],
  )
}

/**
 * 고른 그룹만 지운다. 표는 트랜잭션 하나로 지우고, 끝나면 `VACUUM` 으로 파일을 줄인다. 지우는 쓰기는 대기 표에 넣지 않는다. 서버에
 * 올리는 그룹은 서버가 먼저 지웠다.
 */
export async function clearCacheData(selection: CacheDataSelection): Promise<void> {
  if (!Object.values(selection).some(Boolean)) return

  const keys = await preferences.keys()
  const profiles = selection.cache ? await legacyProfilesOf(keys) : []
  const db = await getBossProfitDb()
  await withServerSyncPaused(async () => {
    for (const statement of statementsFor(selection)) await db.execute(statement)
    for (const profile of profiles) await addMissingCharacterProfile(profile)
  })
  // Preferences 는 트랜잭션에 들지 못해 표가 다 지워진 뒤에 지운다. 표 지우기가 실패하면 아무것도 안 지워진다.
  const removed = keys.filter((key) => (selection.manual && isManualKey(key)) || (selection.cache && isCacheKey(key)))
  await Promise.all(removed.map((key) => preferences.remove(key)))
  // 행을 지워도 SQLite 는 그 공간을 파일 안에 빈 칸으로 남긴다. 트랜잭션 안에서는 돌지 않는다.
  await db.execute('VACUUM')
}

/** 칸마다 보일 건수. 그 그룹을 지우면 사라지는 기록의 수다. */
export interface CacheDataCounts {
  /** 수동 추적 항목이 있는 캐릭터 수 */
  manualCharacters: number
  bossClears: number
  bossDrops: number
  cashbookEntries: number
  /** 강화 합계가 있는 날 수 */
  enhancementDays: number
  /** 이 그룹의 Preferences 키 수. 저장된 쿼리 수는 `features/settings/cache-data.ts` 가 더한다 */
  cacheEntries: number
}

export async function getCacheDataCounts(): Promise<CacheDataCounts> {
  const keys = await preferences.keys()
  const db = await getBossProfitDb()
  const scalar = async (statement: string): Promise<number> => {
    const { values } = await db.query(statement)
    return Number((values?.[0] as { n?: unknown } | undefined)?.n ?? 0)
  }

  return {
    manualCharacters: keys.filter((key) => key.startsWith('manualTrackedContent:')).length,
    bossClears: await scalar('SELECT count(*) AS n FROM boss_profit_entries WHERE clear_recorded_by IS NOT NULL'),
    bossDrops: await scalar('SELECT count(*) AS n FROM boss_drops'),
    cashbookEntries:
      (await scalar('SELECT count(*) AS n FROM cashbook_entries')) + (await scalar('SELECT count(*) AS n FROM inventory_items')),
    enhancementDays: await scalar('SELECT count(DISTINCT history_date) AS n FROM enhancement_totals'),
    cacheEntries: keys.filter(isCacheKey).length,
  }
}
