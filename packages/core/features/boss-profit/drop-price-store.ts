/**
 * 가격 기록 화면의 상태. 한 주를 놓고 드롭에 값을 매긴다.
 *
 * 히스토리 쿼리(`drop-history-query`)와 형제이되 축과 성격이 다르다: 저쪽은 **전 기간 읽기
 * 전용**이고 여기는 **한 주 쓰기**다. 그래서 저장 경로(`savePrice`·`skipPrice`)가 함께 산다.
 *
 * **왜 원본 레코드를 들고 있나**. 저장이 `replaceBossDropRecords`(그룹 통째 교체)라, 한 건의
 * 가격만 고치려 해도 **같은 (ocid, boss, difficulty, periodKey) 의 나머지 드롭을 함께 넘겨야**
 * 한다. 넘기지 않으면 그 그룹의 다른 기록이 사라진다.
 *
 * **읽는 기간 키가 둘이다.** 월간 보스 드롭의 `period_key` 는 달이라 주간 키 조회에 안 걸린다.
 * 보스 수익이 그 보스를 주간 탭의 그 주에 세우므로(`filterRowsForTab`) 값을 매기는 자리도 같은
 * 주에 세운다. 어느 주인가는 `isMonthlyRowInWeek` 한 함수가 정한다.
 *
 * **창을 통째로 읽는다.** 이 화면의 화살표는 한 칸씩 걸으므로 달력의 앞뒤 두 달이 곧 갈 수 있는
 * 곳이다. 기간마다 따로 읽지 않고 저장 계층의 두 조회에 기간 키 **목록**을 넘겨 한 번에 읽은 뒤
 * 메모리에서 기간별로 가른다. 창이 열일곱 주여도 조회는 그대로 둘이다.
 *
 * @see docs/features/item-drop.md 의 `아이템 가격 입력`
 */


/**
 * 기록 한 건의 분배. **방식이 두 수의 뜻을 정한다.**
 *
 * 비율 `1 : 3` 과 균등 `3인` 은 두 수가 같아 숫자로는 못 가른다. 그래서 고른 방식을 함께 싣는다.
 */
export interface DropShare {
  mode: 'even' | 'ratio'
  /** `even` 의 인원. **비율 합과 칸이 다르다.** */
  partySize: number
  myShare: number
  sharesTotal: number
}

import type { FeesValue } from '../../types/input-card'
import { dropFeeFields } from './drop-fees'
import { dropShareFieldsOf } from '../../lib/drop/drop-price'
import { missingOfPeriod } from '../../lib/record-scope'
import { withSqliteFallback, withSqliteTimeout } from './sqlite-guards'
import { create } from 'zustand'
import { dropShareSeedOf, toRecordedDrop } from './rows'
import { NO_WORLD, getBossDropRecords, replaceBossDropRecords } from '../../storage/boss-drops'
import { recordUsageAction } from '../usage-log/record'
import { SAVE_ROUTES } from '../manual-save/routes'
import { runManualSave, type SaveRoute } from '../manual-save/run'
import type { BossDropRecord } from '../../storage/boss-drops'
import {
  getBossProfitRecords,
  getRecordedCharacterOcids,
  getWeeklyPeriodKeysWithRecords,
} from '../../storage/boss-profit'
import type { BossProfitRecord } from '../../storage/boss-profit'
import { getBossPartySettings } from '../../storage/boss-party-settings'
import type { BossPartySetting } from '../../storage/boss-party-settings'
import { getBossPartyPeriodOverrides } from '../../storage/boss-party-period-overrides'
import type { BossPartyPeriodOverride } from '../../storage/boss-party-period-overrides'
import { isMonthlyRowInWeek, monthsOfWeek } from '../../lib/boss/monthly-boss-week'
import { bossRecordsStamp } from './period-cache'
import { dropWindowPeriodKeys } from './period-window'
import { receivePeriodRecords } from './receive-period'
import type { BossCycle } from '../../types'
import { resolveDisplayProfiles } from '../character-profile/resolve'
import { loadHiddenMapleIds } from '../maple-id/inactive'
import { readTrackedOcidsSync } from '../schedule-sync/read-schedule'
import { useRecordScopeStore } from '../server-sync/scope'
import { getAuthMethodsRevision } from '../../storage/api-key'
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import type { BossDifficulty } from '../../types'
import type { RecordedDrop } from '../../types/drops'
import { bossNameOf } from '../../lib/boss/bosses'

/** 목록의 한 줄 = 기록 한 건. 어느 보스·누구의 것인지가 함께 붙어야 값을 매길 수 있다. */
export interface DropPriceEntry {
  /** `(ocid, bossKey, difficulty, periodKey, dropIndex)`. 저장할 때 대상을 되찾는 키다. */
  id: string
  ocid: string
  bossKey: string
  /** 보이는 보스 이름. 보스 표 이름이고, 표에서 빠진 보스면 적어 둔 이름이다. */
  bossName: string
  difficulty: BossDifficulty
  periodKey: string
  dropIndex: number
  drop: RecordedDrop
  /** 값을 안 매긴 기록의 분배 **처음 값**. 처치 기록 · 그 기간만 고친 값 · 파티 설정 중 먼저 있는 것에서 온다. */
  defaultShare: DropShare
}

export interface DropPriceGroup {
  ocid: string
  characterName: string
  imageUrl: string | null
  entries: DropPriceEntry[]
}

export interface DropPriceState {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  /**
   * 기간별로 마지막에 센 미입력 건수. 아이템 가격 입력 버튼의 배지가 읽는다.
   *
   * 창(`windowCache`)은 모듈 변수라 구독할 수 없어서, 창을 채울 때 센 수를 여기 낸다. 다시 세는 동안과
   * 다시 읽기가 실패했을 때는 직전 수가 남는다. 없는 키는 한 번도 못 센 기간이다.
   */
  unpricedCounts: Record<string, number>
  /**
   * 지금 상태가 **어느 기간의 것인가**. 읽기를 걸 때 곧장 바뀐다.
   *
   * 화면이 `status` 만 보면 지난번 기간의 `ready` 를 이번 기간의 사실로 읽어, 기록이 있는데도
   * 빈 상태가 한 프레임 번쩍인다. 둘을 함께 봐야 **아직 안 읽었다** 와 **읽었더니 없더라** 가
   * 갈린다.
   */
  periodKey: string | null
  groups: DropPriceGroup[]
  load: (periodKey: string) => Promise<void>
  /**
   * 창을 미리 채운다. **화면 상태는 안 건드린다.** 보스 수익 화면이 부른다.
   *
   * 저쪽이 이 스토어를 부르는 방향이라야 한다. 반대로 두면 순환 의존이 된다
   * (`drop-price-store` → `store`).
   */
  warmWindow: (periodKey: string) => Promise<void>
  /** `fees` 는 판매 · 분배 수수료와 자동 여부다. 안 넘기면 수수료를 안 센 기록이다 */
  savePrice: (entry: DropPriceEntry, priceMeso: number, share: DropShare, fees?: FeesValue) => Promise<void>
  /** 기록 안함. 값을 매기지 않기로 한 결정을 저장한다(스킵과 다르다 정정). */
  excludePrice: (entry: DropPriceEntry) => Promise<void>
}

// 히스토리와 같은 사정. 여기서 실패를 빈 배열로 바꾸면 "기록이 없습니다"라는 **거짓 빈 상태**가
// 된다. 실패는 실패로 알린다.

function entryId(record: Pick<BossDropRecord, 'ocid' | 'bossKey' | 'difficulty' | 'periodKey' | 'dropIndex'>): string {
  return `${record.ocid}|${record.bossKey}|${record.difficulty}|${record.periodKey}|${record.dropIndex}`
}

/**
 * 저장 그룹의 키. `replaceBossDropRecords` 의 단위다(`dropIndex` 는 빠진다).
 *
 * `difficulty` 를 `string` 으로 받는 것은 저장 계층이 난이도를 좁히지 않은 문자열로 들고
 * 있어서다. 같은 키 함수를 저장 행과 화면 엔트리 양쪽에 쓰려면 넓은 쪽에 맞춰야 한다.
 */
function saveGroupKey(entry: { ocid: string; bossKey: string; difficulty: string; periodKey: string }): string {
  return `${entry.ocid}|${entry.bossKey}|${entry.difficulty}|${entry.periodKey}`
}

/**
 * 드롭 묶음의 분배 처음 값을 고르는 함수. 처치 기록 → 그 기간만 고친 값 → 파티 설정 → 1인 기본 순서다.
 *
 * 처치를 기록할 때 고친 인원과 비율이 그 판을 가장 정확히 말해서 기록이 먼저다. 처치 전에 적은 드롭은
 * 기록이 없으므로 보스 관리의 값으로 연다.
 */
function shareSeedResolver(
  profitRecords: BossProfitRecord[],
  overrides: BossPartyPeriodOverride[],
  settings: BossPartySetting[],
): (record: BossDropRecord) => DropShare {
  const recorded = new Map(profitRecords.map((row) => [saveGroupKey(row), row] as const))
  const overridden = new Map(overrides.map((row) => [saveGroupKey(row), row] as const))
  // 파티 설정은 기간을 안 가른다.
  const comboKey = (row: { ocid: string; bossKey: string; difficulty: string }) =>
    `${row.ocid}|${row.bossKey}|${row.difficulty}`
  const configured = new Map(settings.map((row) => [comboKey(row), row] as const))

  return (record) => {
    const source =
      recorded.get(saveGroupKey(record)) ?? overridden.get(saveGroupKey(record)) ?? configured.get(comboKey(record))
    return source === undefined
      ? dropShareSeedOf(1, {})
      : dropShareSeedOf(source.partySize, { myShare: source.crystalMyShare, sharesTotal: source.crystalSharesTotal })
  }
}

function buildGroups(
  records: BossDropRecord[],
  characters: Map<string, { characterName: string; imageUrl: string | null }>,
  shareSeedOf: (record: BossDropRecord) => DropShare,
): DropPriceGroup[] {
  const groups: DropPriceGroup[] = []
  const indexByOcid = new Map<string, number>()

  for (const record of records) {
    const character = characters.get(record.ocid)
    // 이름을 모르는 캐릭터는 그룹을 만들지 않는다. ocid 를 이름 대신 쓰면 화면에 해시가 뜬다
    // (히스토리 스토어와 같은 규약).
    if (character === undefined) continue

    let index = indexByOcid.get(record.ocid)
    if (index === undefined) {
      index = groups.length
      indexByOcid.set(record.ocid, index)
      groups.push({ ocid: record.ocid, ...character, entries: [] })
    }
    groups[index].entries.push({
      id: entryId(record),
      ocid: record.ocid,
      bossKey: record.bossKey,
      bossName: bossNameOf(record.bossKey, record.boss),
      difficulty: record.difficulty as BossDifficulty,
      periodKey: record.periodKey,
      dropIndex: record.dropIndex,
      drop: toRecordedDrop(record),
      defaultShare: shareSeedOf(record),
    })
  }

  return groups
}

/** 창 한 칸. 어느 판에서 읽었나가 함께 붙는다 */
interface WindowEntry {
  groups: DropPriceGroup[]
  stamp: string
}

/**
 * 기간별 그룹 표. 화면이 왕복해도 살아 있어야 해서 스토어 상태가 아니라 모듈 변수다.
 *
 * 판이 다른 줄은 없는 것으로 친다. 판은 보스 수익의 기간 표와 **같은 값**이라 가격 한 건을
 * 적으면 둘이 함께 낡는다.
 */
const windowCache = new Map<string, WindowEntry>()

/** 창의 판. 기록의 판에 추적 목록과 인증 수단의 판을 더했다. 둘 중 하나가 바뀌면 숨는 메이플 ID 가 바뀐다 */
function dropWindowStamp(): string {
  return `${bossRecordsStamp()}|${getAuthMethodsRevision()}|${(readTrackedOcidsSync() ?? []).join(',')}`
}

function readWindowCache(periodKey: string, stamp: string): DropPriceGroup[] | null {
  const entry = windowCache.get(periodKey)
  return entry === undefined || entry.stamp !== stamp ? null : entry.groups
}

/** 값을 안 매긴 기록 수. 가격 입력 화면의 `입력` 알약 수와 같은 정의다. */
export function countUnpricedDrops(groups: readonly DropPriceGroup[]): number {
  return groups.reduce(
    (sum, group) => sum + group.entries.filter((entry) => entry.drop.priceState === undefined).length,
    0,
  )
}

/**
 * 채운 창의 기간별 미입력 건수를 낸다.
 *
 * 읽는 사이 판이 바뀌었으면 안 낸다. 옛 판의 수가 늦게 도착해 뒤따른 채우기의 새 수를 덮으면 안 된다.
 */
function publishUnpricedCounts(built: Map<string, DropPriceGroup[]>, stamp: string): void {
  if (dropWindowStamp() !== stamp) return
  const counts: Record<string, number> = {}
  for (const [key, groups] of built) {
    counts[key] = countUnpricedDrops(groups)
  }
  useDropPriceStore.setState((state) => ({ unpricedCounts: { ...state.unpricedCounts, ...counts } }))
}

/**
 * 창 전체를 **조회 둘로** 읽어 표를 채운다. 실패하면 `null`.
 *
 * 실패를 빈 표로 바꾸지 않는다. 그러면 화면이 `기록이 없습니다` 라는 거짓 빈 상태를 그린다.
 */
async function fillWindowCache(periodKey: string): Promise<Map<string, DropPriceGroup[]> | null> {
  // **읽기 전에 찍는다.** 읽는 중에 들어온 변경을 본 것으로 표시하면 그 변경을 영영 놓친다.
  const stamp = dropWindowStamp()
  const cycle: BossCycle = isMonthlyPeriodKey(periodKey) ? 'monthly' : 'weekly'
  const windowKeys = dropWindowPeriodKeys(cycle, periodKey, new Date())

  // 추적 목록으로 범위를 정하면 캐릭터를 관리 목록에서 뺀 순간 그 캐릭터의 미입력 드롭을
  // 여기서 못 고친다. 그런데 보스 수익과 가계부는 그 건수를 계속 `미입력 n` 으로 센다.
  const tracked = (await getTrackedCharacterOcids()) ?? []
  const [recorded, hidden] = await Promise.all([getRecordedCharacterOcids().catch(() => []), loadHiddenMapleIds()])
  const ocids = [...new Set([...tracked, ...recorded])].filter((ocid) => !hidden.ocids.has(ocid))
  const built = new Map<string, DropPriceGroup[]>()
  if (ocids.length === 0) {
    for (const key of windowKeys) {
      built.set(key, [])
      windowCache.set(key, { groups: [], stamp })
    }
    publishUnpricedCounts(built, stamp)
    return built
  }

  // 주간 키로 열었으면 그 주가 품은 달도 함께 읽는다. 그 달의 월간 보스가 이 주에 설 수 있다.
  // 달 경계 주는 달이 둘이다 - 하나만 읽으면 9/1 에 잡은 9월 보스의 드롭이 그 주에 안 걸린다.
  const monthKeys = cycle === 'weekly' ? [...new Set(windowKeys.flatMap(monthsOfWeek))] : []
  const queryKeys = [...new Set([...windowKeys, ...monthKeys])]

  try {
    // 드롭과 수익 기록을 함께 읽는다. 후자는 **분배 처음 값** 과, 월간 보스가 어느 주에 서는지를
    // 정하는 처치 여부·처치일에 쓴다. 파티 설정 둘은 처치 전에 적은 드롭의 처음 값이다. 그 읽기가
    // 실패하면 1인으로 연다. 처음 값 하나 때문에 가격을 못 매기는 것보다 낫다.
    const [allDropRecords, profitRecords, weekLists, overrides, settings] = await Promise.all([
      withSqliteTimeout(getBossDropRecords(ocids, queryKeys)),
      withSqliteTimeout(getBossProfitRecords(ocids, queryKeys)),
      Promise.all(
        monthKeys.map(async (monthKey) =>
          [monthKey, await withSqliteTimeout(getWeeklyPeriodKeysWithRecords(ocids, monthKey))] as const,
        ),
      ),
      withSqliteFallback(getBossPartyPeriodOverrides(ocids, queryKeys), []),
      withSqliteFallback(getBossPartySettings(ocids), []),
    ])
    const weeksByMonth = new Map(weekLists)
    const shareSeedOf = shareSeedResolver(profitRecords, overrides, settings)

    // 이름은 창 전체에 한 번만 묻는다. 기간마다 물으면 왕복이 창의 칸 수만큼 는다.
    const profiles = await resolveDisplayProfiles(allDropRecords.map((record) => record.ocid))
    const characters = new Map<string, { characterName: string; imageUrl: string | null }>()
    for (const [ocid, profile] of profiles) {
      characters.set(ocid, { characterName: profile.name, imageUrl: profile.imageUrl })
    }

    for (const key of windowKeys) {
      const weekMonths = cycle === 'weekly' ? monthsOfWeek(key) : []
      const dropRecords = allDropRecords.filter(
        (record) =>
          record.periodKey === key ||
          (weekMonths.includes(record.periodKey) &&
            standsInWeek(record, key, profitRecords, weeksByMonth.get(record.periodKey) ?? [])),
      )
      const groups = buildGroups(dropRecords, characters, shareSeedOf)
      built.set(key, groups)
      windowCache.set(key, { groups, stamp })
    }
    publishUnpricedCounts(built, stamp)
    return built
  } catch {
    return null
  }
}

export function clearDropWindowForTests(): void {
  windowCache.clear()
}

/** 도는 `warmWindow` 채우기. 도는 동안 들어온 부탁은 `queuedWarmKey` 하나로 접는다. */
let warmInFlight: Promise<unknown> | null = null
let queuedWarmKey: string | null = null

export const useDropPriceStore = create<DropPriceState>((set, get) => ({
  status: 'idle',
  periodKey: null,
  groups: [],
  unpricedCounts: {},

  async load(periodKey) {
    // 창은 서버에서 받지 않은 기간도 빈 목록으로 든다. 창보다 먼저 본다.
    const missing = missingOfPeriod(useRecordScopeStore.getState().scope, periodKey)
    if (missing !== null && !(await receivePeriodRecords(periodKey, () => set({ status: 'loading', periodKey })))) {
      if (get().periodKey === periodKey) set({ status: 'failed', periodKey, groups: [] })
      return
    }
    const cached = readWindowCache(periodKey, dropWindowStamp())
    if (cached !== null) {
      set({ status: 'ready', periodKey, groups: cached })
      return
    }

    set({ status: 'loading', periodKey })
    const built = await fillWindowCache(periodKey)
    // 읽는 사이에 기간을 옮겼으면 이 답은 다른 기간의 것이다.
    if (get().periodKey !== periodKey) return
    if (built === null) {
      set({ status: 'failed', groups: [] })
      return
    }
    set({ status: 'ready', groups: built.get(periodKey) ?? [] })
  },

  async warmWindow(periodKey) {
    // 자동 기록처럼 쓰기가 몰려 오면 쓰기마다 불린다. 도는 채우기가 끝난 뒤 한 번만 다시 채운다.
    if (warmInFlight !== null) {
      queuedWarmKey = periodKey
      return
    }
    if (readWindowCache(periodKey, dropWindowStamp()) !== null) return
    warmInFlight = fillWindowCache(periodKey)
    try {
      await warmInFlight
    } finally {
      warmInFlight = null
    }
    const queued = queuedWarmKey
    queuedWarmKey = null
    if (queued !== null) void get().warmWindow(queued)
  },

  async savePrice(entry, priceMeso, share, fees) {
    await writePrice(get, set, entry, enteredPatch(priceMeso, share, fees))
  },

  async excludePrice(entry) {
    await writePrice(get, set, entry, EXCLUDED_PATCH)
  },
}))

/** 한 드롭이 든 저장 그룹의 드롭 전부. 화면이 읽지 않은 기간이라 저장소에서 다시 읽는다. */
async function storedSiblingsOf(record: BossDropRecord): Promise<{ entries: DropPriceEntry[]; target: DropPriceEntry }> {
  const [records, profitRecords, overrides, settings] = await Promise.all([
    getBossDropRecords([record.ocid], [record.periodKey]),
    getBossProfitRecords([record.ocid], [record.periodKey]),
    withSqliteFallback(getBossPartyPeriodOverrides([record.ocid], [record.periodKey]), []),
    withSqliteFallback(getBossPartySettings([record.ocid]), []),
  ])
  const shareSeedOf = shareSeedResolver(profitRecords, overrides, settings)
  const groupKey = saveGroupKey(record)
  const entries = records
    .filter((each) => saveGroupKey(each) === groupKey)
    .sort((a, b) => a.dropIndex - b.dropIndex)
    .map(
      (each): DropPriceEntry => ({
        id: entryId(each),
        ocid: each.ocid,
        bossKey: each.bossKey,
        bossName: bossNameOf(each.bossKey, each.boss),
        difficulty: each.difficulty as BossDifficulty,
        periodKey: each.periodKey,
        dropIndex: each.dropIndex,
        drop: toRecordedDrop(each),
        defaultShare: shareSeedOf(each),
      }),
    )
  const target = entries.find((each) => each.id === entryId(record))
  if (target === undefined) throw new Error(`드롭 기록이 없습니다: ${entryId(record)}`)
  return { entries, target }
}

/**
 * 기간을 가리지 않고 드롭 하나를 가격 카드에 올릴 모양으로 읽는다. 인벤토리가 쓴다. 분배 처음 값은 가격 입력 화면과 같은
 * 규칙이다.
 */
export async function loadDropPriceEntry(record: BossDropRecord): Promise<DropPriceEntry> {
  return (await storedSiblingsOf(record)).target
}

/** 기간을 가리지 않고 드롭 하나에 값을 매긴다. 같은 저장 그룹의 드롭을 저장소에서 다시 읽어 함께 쓴다. */
export async function saveDropPriceOf(
  record: BossDropRecord,
  priceMeso: number,
  share: DropShare,
  fees: FeesValue | undefined,
): Promise<void> {
  const { entries, target } = await storedSiblingsOf(record)
  await writeGroup(target, entries, enteredPatch(priceMeso, share, fees), SAVE_ROUTES.itemDropPrice)
}

/**
 * 기간을 가리지 않고 드롭 하나를 `기록 안함` 으로 둔다. 같은 저장 그룹의 드롭을 저장소에서 다시 읽어 함께 쓴다.
 *
 * @param route 이 저장의 서버 경로. 가격 카드의 `기록 안함` 이 아닌 화면이 자기 경로를 줌
 */
export async function excludeDropPriceOf(record: BossDropRecord, route: SaveRoute = SAVE_ROUTES.itemDropPrice): Promise<void> {
  const { entries, target } = await storedSiblingsOf(record)
  await writeGroup(target, entries, EXCLUDED_PATCH, route)
}

/** `YYYY-MM` 인가. 주간 키는 `YYYY-MM-DD` 라 길이로 갈린다(스토어가 쓰는 것과 같은 판정). */
function isMonthlyPeriodKey(periodKey: string): boolean {
  return periodKey.length === 'YYYY-MM'.length
}

/**
 * 달 키로 읽힌 이 드롭이 **보고 있는 주에 서는가**.
 *
 * 판정은 보스 수익이 쓰는 `isMonthlyRowInWeek` 하나에 맡긴다. 여기서 규칙을 새로 쓰면 저쪽에는
 * 보이는데 값은 못 매기는 주가 생긴다.
 *
 * `isComplete` 는 **그 달의 수익 기록이 있는가**다. 기록은 완료된 보스만 남으므로 그것이 곧 처치
 * 여부이고, 아직 안 잡은 월간 보스는 이번 주에 선다.
 */
function standsInWeek(
  record: BossDropRecord,
  weeklyPeriodKey: string,
  profitRecords: readonly { ocid: string; bossKey: string; difficulty: string; periodKey: string; defeatedOn?: string | null }[],
  weeksWithRecords: readonly string[],
): boolean {
  const profit = profitRecords.find((candidate) => saveGroupKey(candidate) === saveGroupKey(record))
  return isMonthlyRowInWeek({
    weeklyPeriodKey,
    monthlyPeriodKey: record.periodKey,
    isComplete: profit !== undefined,
    defeatedOn: profit?.defeatedOn ?? null,
    weeksWithRecords,
    now: new Date(),
  })
}

/**
 * 한 건의 가격을 고치고 그룹 전체를 다시 쓰는 저장.
 *
 * 낙관적 갱신을 하지 않는다. 쓰기가 성공한 뒤에 상태를 바꾼다. 실패하면 **던져서** 화면이
 * 토스트로 알리게 한다(조용히 삼키면 값이 저장된 줄 알고 화면을 떠난다).
 */
type PricePatch = Pick<
  RecordedDrop,
  | 'priceState'
  | 'priceMeso'
  | 'priceSplitMode'
  | 'pricePartySize'
  | 'priceShare'
  | 'priceMyShare'
  | 'saleFeePercent'
  | 'splitFeePercent'
  | 'saleFeeAuto'
  | 'splitFeeAuto'
  | 'saleReceivedMeso'
>

/** 값을 매긴 패치. 가격 입력 화면과 인벤토리가 같은 값을 쓴다. */
function enteredPatch(priceMeso: number, share: DropShare, fees: FeesValue | undefined): PricePatch {
  return { priceState: 'entered', priceMeso, ...dropShareFieldsOf(share), ...dropFeeFields(fees) }
}

/** `기록 안함` 패치. 값 · 분배 · 수수료를 비운다. */
const EXCLUDED_PATCH: PricePatch = {
  priceState: 'excluded',
  priceMeso: undefined,
  priceSplitMode: undefined,
  pricePartySize: undefined,
  priceShare: undefined,
  priceMyShare: undefined,
  ...dropFeeFields(undefined),
}

/**
 * 저장 그룹 하나를 다시 쓴다. `siblings` 는 그 그룹의 드롭 전부(드롭 차례)다. 하나라도 빠지면 그 드롭이 지워진다.
 */
async function writeGroup(entry: DropPriceEntry, siblings: readonly DropPriceEntry[], patch: PricePatch, route: SaveRoute): Promise<void> {
  const nextDrops = siblings.map((candidate) =>
    candidate.id === entry.id ? { ...candidate.drop, ...patch } : candidate.drop,
  )

  await runManualSave(route, (session) =>
    replaceBossDropRecords(
      entry.ocid,
      entry.bossKey,
      entry.difficulty,
      entry.periodKey,
      nextDrops,
      new Date().toISOString(),
      // 가격만 고치는 경로다. 월드는 기존 행이 물려주므로 여기서 모를 수 있다.
      NO_WORLD,
      session,
    ),
  )
  recordUsageAction('drop-save')
}

async function writePrice(
  get: () => DropPriceState,
  set: (partial: Partial<DropPriceState>) => void,
  entry: DropPriceEntry,
  patch: PricePatch,
): Promise<void> {
  const groupKey = saveGroupKey(entry)
  const siblings = get()
    .groups.flatMap((group) => group.entries)
    .filter((candidate) => saveGroupKey(candidate) === groupKey)
    .sort((a, b) => a.dropIndex - b.dropIndex)

  await writeGroup(entry, siblings, patch, SAVE_ROUTES.itemDropPriceRun)

  set({
    groups: get().groups.map((group) => ({
      ...group,
      entries: group.entries.map((candidate) =>
        candidate.id === entry.id ? { ...candidate, drop: { ...candidate.drop, ...patch } } : candidate,
      ),
    })),
  })
}
