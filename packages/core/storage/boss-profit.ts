import { bossDifficultyIdOf, bossNameOf, supportedDifficultiesOf } from '../lib/boss/bosses'
import { getWeeklyPeriodKeysInMonth } from '../lib/boss/boss-profit-period'
import { periodKeyOfCode } from '../lib/boss/period-code'
import { isDateReceived } from '../lib/record-scope'
import { findWorld, findWorldById, worldNameOf } from '../lib/world/worlds'
import type { CrystalLimitRecord } from '../lib/boss/crystal-limit'
import {
  ENTRY_ID_OF_KEY,
  ENTRY_KEY_WHERE,
  NO_SPLIT_VALUES,
  SPLIT_COLUMN_NAMES,
  deleteEntryIfEmpty,
  entryKeyOf,
  entryKeyValues,
  periodCodeFor,
  periodCodesOf,
  shareOf,
  splitValues,
  visiblePeriodsSql,
} from './boss-periods'
import { bumpBossDropRecordsRevision } from './boss-drops'
import type { SqliteDbConnection } from './ports'
import { notifyAfterBatch } from './record-revision-batch'
import { inRecordTransaction, type SaveSession } from './save-session'
import { moveServerSyncAfter } from './server-sync-queue'
import { getServerSyncScope } from './server-sync-scope'
import { getBossProfitDb } from './sqlite/db'
import { NEW_UUID_SQL } from './sqlite/uuid'
import { inTransaction } from './sqlite/transaction'
import type { BossCycle } from '../types/scheduler'

export interface BossProfitRecord {
  ocid: string
  /** 보스 key. 기본키에 든다. */
  bossKey: string
  /** 보스 이름. 저장하지 않고 읽을 때 key 로 보스 표에서 찾는다. 표에 없는 key 면 key 다. 쓸 때는 안 본다. */
  boss: string
  /** 난이도 key(`easy` 등). */
  difficulty: string
  cycle: BossCycle
  periodKey: string
  partySize: number
  priceMeso: number
  payoutMeso: number
  /** 그 건의 결정석 분배 비율. `null` 이면 파티 인원으로 균등이라 옛 기록이 그대로 맞는다. */
  crystalMyShare: number | null
  crystalSharesTotal: number | null
  /** 차액 송금의 수수료율 스냅샷. 그 처치를 계산한 요율이고, 비율 분배는 늘 있다. */
  splitFeePercent: number | null
  /** 송금 수수료가 등급을 따라가나. 없으면 손으로 고른 값이다 */
  splitFeeAuto?: boolean
  /** 분배 방식 `제외`. 결정석을 팔지 않은 처치라 `payoutMeso` 가 0 이다 */
  crystalExcluded?: boolean
  /** 주간 결정석 판매 한도를 넘긴 처치. 읽을 때만 오고 `payoutMeso` 는 0 으로 온다. 쓸 때는 안 본다 */
  overCrystalLimit?: boolean
  recordedAt: string // ISO 8601
  /**
   * 기록 시점의 월드 스냅샷. `null` 이면 "월드 모름"이고 월드별 결정석 집계에서
   * 제외된다.
   *
   * 파생값(캐시된 `character/basic` 의 `world_name`)으로 두면 **월드 리프가 모든 과거 주의 귀속을
   * 소급 이동**시킨다. 그러면 지난 주의 판매 한도 줄(2026-11-19 전 주는 월드, 그 뒤는 일반 월드와
   * 챌린저스 월드)까지 바뀌므로 기록에 박아 고정한다.
   */
  world: string | null
  /** 기록 시점의 월드 key. 집계는 이 값으로 가른다. 저장되는 것은 이 값이고 `world` 는 읽을 때 이 값으로 찾는다 */
  worldKey: string | null
  /**
   * 며칟날 잡았나(KST `YYYY-MM-DD`). 모르면 `null`.
   *
   * 가계부의 월간 칸이 첫 소비자였고, 이제 **월간 보스를 어느 주에 세울지**도 이 값이 정한다
   * (`lib/boss/monthly-boss-week`). 월간 기록의 `period_key` 는 달이라 그 자체로는 주를 못 든다.
   *
   * **읽을 때는 언제나 있고 쓸 때는 없다.** `upsertBossProfitRecord` 는 이 칸을 안 건드린다.
   * 날짜는 나중에 `setBossProfitDefeatedOn` 이 따로 채운다. 그래서 옵셔널이다.
   */
  defeatedOn?: string | null
  /**
   * 누가 썼나. `auto` 는 동기화가 쓴 기록이고 `manual` 은 사용자가 직접 적은 완료다.
   *
   * 칸이 생기기 전 기록은 `NULL` 이라 읽을 때 `auto` 로 본다. 이 값이 바꾸는 것은 표식 · 수정 ·
   * 취소가 붙는가 하나이고, 세는 방법은 자동 기록과 한 글자도 다르지 않다.
   */
  source?: BossProfitRecordSource
}

/** 기록을 쓴 주체. */
export type BossProfitRecordSource = 'auto' | 'manual'

/**
 * 처치를 쓴다. 수익 건이 처치 전이어도(그 기간 값이나 드롭만 있음) 처치로 덮는다. 그 기간 값은 처치 값에 덮여 사라진다.
 *
 * 처치 날짜는 안 적는다. 월드는 아는 값이 있을 때만 덮는다. 파티원 수 수정처럼 월드를 모르는 경로에서
 * 다시 써도(그때 `null` 을 넘긴다) 이미 박아 둔 스냅샷을 지우지 않는다.
 */
const UPSERT_SQL = `
  INSERT INTO boss_profit_entries
    (id, ocid, boss_difficulty_id, period_code, world_id, crystal_price_meso, crystal_received_meso, clear_recorded_by,
     ${SPLIT_COLUMN_NAMES.join(', ')}, created_at, updated_at)
  VALUES (${NEW_UUID_SQL}, ?, ?, ?, ?, ?, ?, ?, ${SPLIT_COLUMN_NAMES.map(() => '?').join(', ')}, ?, ?)
  ON CONFLICT (ocid, boss_difficulty_id, period_code) DO UPDATE SET
    world_id = COALESCE(excluded.world_id, boss_profit_entries.world_id),
    crystal_price_meso = excluded.crystal_price_meso,
    crystal_received_meso = excluded.crystal_received_meso,
    clear_recorded_by = excluded.clear_recorded_by,
    ${SPLIT_COLUMN_NAMES.map((column) => `${column} = excluded.${column}`).join(',\n    ')},
    updated_at = excluded.updated_at
`

/** 처치한 수익 건만 고르는 조건. */
const CLEARED = 'clear_recorded_by IS NOT NULL'

const placeholders = (values: readonly unknown[]): string => values.map(() => '?').join(', ')

/**
 * 처치 기록이 바뀔 때마다 오르는 수. **이 표를 캐시하는 쪽이 **내 스냅샷이 낡았나** 를
 * 물을 수 있게** 하는 값이다. `storage/boss-drops` 의 그것과 같은 물건이고
 * 같은 규칙을 따른다.
 *
 * **쓰기 셋 전부에서 오른다**. 이 쓰기는 저쪽이 안 읽는 칸이다 로 고르지 않는다. 그 판단은
 * 읽는 쪽이 늘 때마다 다시 해야 하고, 한 번 틀리면 증상이 가끔 안 맞는다 로 나타나 잡기 어렵다.
 * 이 수의 뜻은 ****이 표가 바뀌었다** 하나**다.
 *
 * **영속화하지 않는다.** 프로세스와 함께 사라지는 것이 맞다. 앱을 다시 켜면 어느 캐시든 비어 있다.
 */
let recordsRevision = 0
const revisionListeners = new Set<() => void>()

export function getBossProfitRecordsRevision(): number {
  return recordsRevision
}

/**
 * 판이 오를 때 부를 함수를 건다. 풀 함수를 돌려준다.
 *
 * `storage/boss-drops` 의 같은 이름 함수와 같은 물건이다. 쓰기마다 곧바로 다시 읽어야 하는 쪽이 쓴다.
 */
export function subscribeBossProfitRecordsRevision(listener: () => void): () => void {
  revisionListeners.add(listener)
  return () => {
    revisionListeners.delete(listener)
  }
}

function notifyRevisionListeners(): void {
  for (const listener of revisionListeners) listener()
}

function bumpRecordsRevision(): void {
  recordsRevision += 1
  notifyAfterBatch(notifyRevisionListeners)
}

/** 이 모듈 밖에서 수익 건 · 분배 설정을 고쳤을 때 판을 올린다. 올리기가 거절된 기록을 지우거나 서버 id 로 바꿀 때 부른다. */
export function bumpBossProfitRecordsRevision(): void {
  bumpRecordsRevision()
}

/** 테스트 전용. 모듈 수준 상태라 테스트끼리 오염된다. 프로덕션에서 부르지 말 것. */
export function resetBossProfitRecordsRevisionForTests(): void {
  recordsRevision = 0
}

function upsertValues(record: BossProfitRecord): unknown[] {
  return [
    ...entryKeyValues(record),
    findWorld(record.worldKey)?.id ?? null,
    record.priceMeso,
    record.payoutMeso,
    record.source ?? 'auto',
    ...splitValues(record, true),
    record.recordedAt,
    record.recordedAt,
  ]
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장의 트랜잭션 안에서 쓰고 서버가 받은 뒤에 확정됨
 */
export async function upsertBossProfitRecord(record: BossProfitRecord, session?: SaveSession): Promise<void> {
  await inRecordTransaction(session, (db) => db.run(UPSERT_SQL, upsertValues(record)))
  // **쓰기가 끝난 뒤**에 올린다. 중간에 던지면 표가 안 바뀐 것이라, 그때 올리면 읽는 쪽이 헛일한다.
  bumpRecordsRevision()
}

/** 처치 칸 · 분배를 비워 처치만 걷는 쓰기. 수익 건과 그 드롭 · 그 기간 값이 아닌 칸은 남는다 */
const UNCLEAR_SQL = `
  UPDATE boss_profit_entries
     SET crystal_price_meso = NULL, crystal_received_meso = NULL, cleared_date = NULL, clear_recorded_by = NULL,
         over_crystal_sale_limit = NULL, ${SPLIT_COLUMN_NAMES.map((column) => `${column} = ?`).join(', ')}
   WHERE id = ?`

/**
 * 직접 완료의 난이도를 바꾸는 쓰기. 옛 처치를 걷고(수익 건은 남김) 새 난이도의 처치를 한 트랜잭션에서 쓰고, 새 수익 건의 대기 줄을
 * 옛 수익 건 뒤에 둠. 서버가 새 처치를 먼저 받으면 옛 처치와 같은 기간 · 보스의 처치라 거절하고, 옛 수익 건을 지우면 그 지우기가
 * 서버가 아직 옮기지 않은 드롭을 함께 지움
 *
 * @param previous 옛 난이도의 처치 기록 key
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장의 트랜잭션 안에서 쓰고 서버가 받은 뒤에 확정됨
 */
export async function changeBossProfitRecordDifficulty(
  previous: BossProfitRecordKey,
  record: BossProfitRecord,
  session?: SaveSession,
): Promise<void> {
  await inRecordTransaction(session, async (db) => {
    const clearedIdOf = async (key: BossProfitRecordKey): Promise<string | undefined> => {
      const { values } = await db.query(`SELECT id FROM boss_profit_entries WHERE ${CLEARED} AND ${ENTRY_KEY_WHERE}`, entryKeyValues(key))
      return (values ?? [])[0]?.id as string | undefined
    }
    const previousId = await clearedIdOf(previous)
    if (previousId !== undefined) await db.run(UNCLEAR_SQL, [...NO_SPLIT_VALUES, previousId])
    await db.run(UPSERT_SQL, upsertValues(record))
    const recordId = await clearedIdOf(record)
    if (previousId !== undefined && recordId !== undefined) await moveServerSyncAfter(db, recordId, previousId)
  })
  bumpRecordsRevision()
}

const FILL_MISSING_WORLD_SQL = `
  UPDATE boss_profit_entries SET world_id = ? WHERE ${CLEARED} AND world_id IS NULL AND ocid = ?
`

/**
 * `world` 가 비어 있는 기존 기록을 지금 아는 월드로 채우는 보정.
 *
 * 컬럼을 새로 더했으므로 그전 기록에는 월드가 없다. `NULL` 로 두면 안전하지만 기존 사용자의 과거 주
 * 결정석 칩이 통째로 사라지고, 현재 월드로 채우면 **이미 리프한 캐릭터의 과거만** 잘못 고정된다.
 * 아직 실사용자가 없어(사용자 확인) 후자를 택했다. **배포 후에는 할 수 없는 선택이므로
 * 지금 하지 않으면 비용이 커진다.**
 *
 * `world_key IS NULL` 조건이 멱등성을 보장한다. 한 번 채워진 기록은 이후 호출에 걸리지 않으므로 리프
 * 후에 다시 실행돼도 과거 스냅샷을 덮어쓰지 않는다.
 */
export async function fillMissingRecordWorlds(
  worldByOcid: Map<string, { world: string; worldKey: string | null }>,
): Promise<void> {
  if (worldByOcid.size === 0) {
    return
  }
  const db = await getBossProfitDb()
  // 월드 표에 없는 월드는 key 가 없어 적을 값이 없다. 모름으로 남긴다.
  await inTransaction(db, async () => {
    for (const [ocid, { worldKey }] of worldByOcid) {
      const worldId = findWorld(worldKey)?.id
      if (worldId === undefined) continue
      await db.run(FILL_MISSING_WORLD_SQL, [worldId, ocid])
    }
  })
  bumpRecordsRevision()
}

/** 받은 몫. 한도를 넘긴 처치는 원래 몫을 남겨 둔 채 0 으로 읽는다. 다시 판정할 때 그 몫이 차례를 정한다 */
const RECORD_SELECT = `
  SELECT *, CASE WHEN over_crystal_sale_limit = 1 THEN 0 ELSE crystal_received_meso END AS payout_meso
    FROM boss_profit_entries`

/** 처치한 줄을 기록으로. 게임 데이터에 없는 난이도 줄이면 `null` 이다. */
function rowToRecord(row: Record<string, unknown>): BossProfitRecord | null {
  const key = entryKeyOf(row)
  const share = shareOf(row)
  if (key === null || share === null) return null
  const worldKey = findWorldById(row.world_id as string | null)?.key ?? null
  return {
    ocid: row.ocid as string,
    bossKey: key.bossKey,
    boss: bossNameOf(key.bossKey, key.bossKey),
    difficulty: key.difficulty,
    cycle: key.cycle,
    periodKey: key.periodKey,
    ...share,
    priceMeso: row.crystal_price_meso as number,
    payoutMeso: row.payout_meso as number,
    overCrystalLimit: Number(row.over_crystal_sale_limit) === 1,
    recordedAt: row.updated_at as string,
    world: worldKey === null ? null : worldNameOf(worldKey, worldKey),
    worldKey,
    defeatedOn: (row.cleared_date as string | null | undefined) ?? null,
    source: row.clear_recorded_by === 'manual' ? 'manual' : 'auto',
  }
}

function recordsOf(rows: readonly Record<string, unknown>[] | undefined, startWeekKey?: string | null): BossProfitRecord[] {
  return (rows ?? []).flatMap((row) => {
    const record = rowToRecord(row)
    if (record === null) return []
    return startWeekKey == null ? [record] : [{ ...record, defeatedOn: shownDefeatedOn(record.defeatedOn ?? null, startWeekKey) }]
  })
}

/**
 * 화면이 보는 잡은 날. 시작 주 목요일 앞이면 그 목요일이다. 보이는 기록 가운데 그 앞의 날을 든 것은 그 목요일이 든 달의 월간 보스뿐이다.
 * 그 보스는 시작 주 목요일의 첫 응답에 이미 완료로 나오고, 실제 날짜는 지우지 않아 시작일을 다시 앞당기면 돌아온다.
 */
function shownDefeatedOn(defeatedOn: string | null, startWeekKey: string): string | null {
  return defeatedOn !== null && defeatedOn < startWeekKey ? startWeekKey : defeatedOn
}

/** 줄의 키 넷. 게임 데이터에 없는 난이도 줄이면 `null` 이다. */
function recordKeyOf(row: Record<string, unknown>): BossProfitRecordKey | null {
  const key = entryKeyOf(row)
  return key === null ? null : { ocid: row.ocid as string, bossKey: key.bossKey, difficulty: key.difficulty, periodKey: key.periodKey }
}

/**
 * 기록을 하나라도 남긴 캐릭터. **추적 목록과 무관하다.**
 *
 * 화면이 `누구의 것을 그릴까` 를 추적 목록에 물으면, 캐릭터를 관리 목록에서 빼는 순간 지운 적
 * 없는 과거 수익이 통째로 사라진다. 기록 자신이 그 답을 갖는다.
 *
 * **드롭 표까지 훑는다.** 결정석 가격을 모르는 보스는 수익 행이 안 남고 드롭만 남아, 수익 표만
 * 보면 그 캐릭터가 드롭 히스토리에서 사라진다.
 *
 * 기간으로 안 자른다. 자르면 부르는 자리마다 어느 기간 키를 넣을지를 다시 정해야 하고(월간 탭은
 * 그 달의 주차 키까지), 안 잘라도 행은 어차피 기록이 있는 기간에만 선다.
 */
export async function getRecordedCharacterOcids(): Promise<string[]> {
  const db = await getBossProfitDb()
  const { values } = await db.query(
    `SELECT DISTINCT ocid FROM boss_profit_entries e
      WHERE ${CLEARED} OR EXISTS (SELECT 1 FROM boss_drops d WHERE d.profit_entry_id = e.id)`,
  )

  return (values ?? []).map((row) => row.ocid as string)
}

/**
 * 이 기간들의 처치 기록.
 *
 * @param startWeekKey 화면이 읽을 때 주는 시작 주 목요일. 그 앞 기간의 기록이 빠지고 그 달의 월간 보스는 그 목요일에 잡은 것으로 읽힌다.
 *   기록을 적거나 판정하는 쪽은 주지 않는다. 숨긴 기록도 봐야 같은 처치를 두 번 적지 않는다
 */
export async function getBossProfitRecords(
  ocids: string[],
  periodKeys: string[],
  startWeekKey?: string | null,
): Promise<BossProfitRecord[]> {
  const codes = periodCodesOf(periodKeys)
  if (ocids.length === 0 || codes.length === 0) {
    return []
  }

  const db = await getBossProfitDb()
  const visible = visiblePeriodsSql(startWeekKey)
  const { values } = await db.query(
    `${RECORD_SELECT} WHERE ${CLEARED} AND ocid IN (${placeholders(ocids)}) AND period_code IN (${placeholders(codes)})${visible.sql}`,
    [...ocids, ...codes, ...visible.values],
  )

  return recordsOf(values, startWeekKey)
}

/** 송금 수수료가 자동인 비율 분배 결정석 기록 전부. 등급 기록이 바뀌면 다시 셀 대상이다. 수수료는 비율로 나눌 때만 쓴다. */
export async function getAutoFeeProfitRecords(): Promise<BossProfitRecord[]> {
  const db = await getBossProfitDb()
  const { values } = await db.query(
    `${RECORD_SELECT} WHERE ${CLEARED} AND split_fee_follows_mvp_grade = 1 AND split_type = 'ratio'`,
  )
  return recordsOf(values)
}

export interface ProfitSplitFeeUpdate {
  ocid: string
  bossKey: string
  difficulty: string
  periodKey: string
  splitFeePercent: number
  payoutMeso: number
}

/** 결정석 기록들의 송금 수수료와 받은 몫을 고쳐 쓴다. 받은 몫은 저장된 값이라 요율과 함께 간다. */
export async function updateProfitSplitFees(updates: readonly ProfitSplitFeeUpdate[]): Promise<void> {
  if (updates.length === 0) return
  const db = await getBossProfitDb()
  await inTransaction(db, async () => {
    for (const update of updates) {
      await db.run(
        `UPDATE boss_profit_entries SET split_fee_percent = ?, crystal_received_meso = ?
         WHERE ${CLEARED} AND id = ${ENTRY_ID_OF_KEY}`,
        [update.splitFeePercent, update.payoutMeso, ...entryKeyValues(update)],
      )
    }
  })
  bumpRecordsRevision()
}

/**
 * 주간 결정석 판매 한도를 판정할 처치 기록. 주간 보스만 주고, 받은 몫은 0 으로 읽기 전의 원래 값이다.
 *
 * @param weekKeys 판정할 주. `'all'` 이면 기록이 있는 모든 주다
 */
export async function getCrystalLimitRecords(
  weekKeys: readonly string[] | 'all',
): Promise<(CrystalLimitRecord & { overCrystalLimit: boolean })[]> {
  const codes = weekKeys === 'all' ? [] : periodCodesOf(weekKeys)
  if (weekKeys !== 'all' && codes.length === 0) return []
  const db = await getBossProfitDb()
  const inWeeks = weekKeys === 'all' ? '' : ` AND period_code IN (${placeholders(codes)})`
  const { values } = await db.query(
    `SELECT id, ocid, boss_difficulty_id, period_code, world_id, crystal_received_meso, split_type, over_crystal_sale_limit
       FROM boss_profit_entries
      WHERE ${CLEARED} AND period_code LIKE 'W%'${inWeeks}`,
    codes,
  )
  return (values ?? []).flatMap((row) => {
    const key = entryKeyOf(row)
    if (key === null) return []
    return [{
      id: row.id as string,
      ocid: row.ocid as string,
      bossKey: key.bossKey,
      difficulty: key.difficulty,
      cycle: key.cycle,
      periodKey: key.periodKey,
      worldKey: findWorldById(row.world_id as string | null)?.key ?? null,
      payoutMeso: row.crystal_received_meso as number,
      crystalExcluded: row.split_type === 'excluded',
      overCrystalLimit: Number(row.over_crystal_sale_limit) === 1,
    }]
  })
}

/**
 * 그 주들의 한도를 넘긴 처치 표시를 다시 매기는 쓰기. 읽기와 쓰기가 한 트랜잭션이라, 앞 트랜잭션을 기다린 판정도 그 트랜잭션이 끝난
 * 뒤의 처치를 읽음. 바뀐 표시가 없으면 판을 올리지 않음
 *
 * @param overOf 읽은 처치에서 한도를 넘긴 처치의 id 를 고르는 함수
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장의 트랜잭션 안에서 쓰고 서버가 받은 뒤에 확정됨
 */
export async function rejudgeCrystalLimit(
  weekKeys: readonly string[] | 'all',
  overOf: (records: readonly CrystalLimitRecord[]) => ReadonlySet<string>,
  session?: SaveSession,
): Promise<void> {
  const changed = await inRecordTransaction(session, async (db) => {
    const records = await getCrystalLimitRecords(weekKeys)
    const over = overOf(records)
    const changes = records.filter((record) => record.overCrystalLimit !== over.has(record.id))
    for (const change of changes) {
      await db.run('UPDATE boss_profit_entries SET over_crystal_sale_limit = ? WHERE id = ?', [over.has(change.id) ? 1 : null, change.id])
    }
    return changes.length > 0
  })
  if (changed) bumpRecordsRevision()
}

/**
 * 그 달에서 **주간 기록이 있는 주차**들. 오름차순이다.
 *
 * 날짜를 모르는 월간 보스를 어느 주에 세울지를 이것이 고른다(`resolveUndatedWeek`). 기록이 없는
 * 주는 이전 기간 게이트에 막혀 열리지 않으므로, 거기에 세우면 금액이 못 가는 자리에 갇힌다.
 *
 * 서버에서 받지 않은 주는 기록이 있는 주로 센다. 빼면 날짜를 모르는 보스가 받은 주로 당겨져 그 주의 합계에 들어간다.
 *
 * @param monthKey `YYYY-MM`. 주간 `period_key` 는 `YYYY-MM-DD` 라 앞 7자가 그 달이다
 */
export async function getWeeklyPeriodKeysWithRecords(
  ocids: string[],
  monthKey: string,
  startWeekKey?: string | null,
): Promise<string[]> {
  const codes = periodCodesOf(getWeeklyPeriodKeysInMonth(monthKey))
  if (ocids.length === 0 || codes.length === 0) {
    return []
  }

  const db = await getBossProfitDb()
  const visible = visiblePeriodsSql(startWeekKey)
  const { values } = await db.query(
    `SELECT DISTINCT period_code FROM boss_profit_entries
      WHERE ${CLEARED} AND ocid IN (${placeholders(ocids)}) AND period_code IN (${placeholders(codes)})${visible.sql}`,
    [...ocids, ...codes, ...visible.values],
  )

  const recorded = (values ?? []).flatMap((row) => periodKeyOfCode(row.period_code as string) ?? [])
  const scope = await getServerSyncScope().catch(() => null)
  const unreceived = getWeeklyPeriodKeysInMonth(monthKey).filter(
    (week) => !isDateReceived(scope, week) && (startWeekKey == null || week >= startWeekKey),
  )
  return [...new Set([...recorded, ...unreceived])].sort()
}

/**
 * 기록이 있는 **가장 가까운 기간**. 없으면 `null`.
 *
 * 화살표가 한 칸씩 걸으면 오래 쉬었다 돌아온 사용자가 예전 기록에 닿는 데 수십 번이 든다.
 * 그 사이는 전부 조회 불가라 같은 화면이다. 여기서 착지할 곳을 바로 낸다.
 *
 * `tab` 이 기준을 정한다. 주간 탭은 weekly 기록만 보고, 월간 탭은 monthly 기록과 그 달에 속한
 * weekly 기록을 함께 본다. weekly 기간 key 는 `YYYY-MM-DD` 라 앞 7자가 그 달이다. 기간 값은 주간과 월간의 차례를 한 줄로
 * 세울 수 없어, 기록이 있는 기간 값을 읽어 key 로 바꾼 뒤 고른다. 한 캐릭터의 기간은 많아야 수백 개다.
 *
 * @param direction `prev` 는 이 키보다 앞선 것 중 가장 큰 것, `next` 는 뒤선 것 중 가장 작은 것
 */
export async function findAdjacentPeriodKeyWithRecords(
  ocids: string[],
  tab: BossCycle,
  periodKey: string,
  direction: 'prev' | 'next',
  startWeekKey?: string | null,
): Promise<string | null> {
  if (ocids.length === 0) {
    return null
  }

  const db = await getBossProfitDb()
  const visible = visiblePeriodsSql(startWeekKey)
  const { values } = await db.query(
    `SELECT DISTINCT period_code FROM boss_profit_entries WHERE ${CLEARED} AND ocid IN (${placeholders(ocids)})${visible.sql}`,
    [...ocids, ...visible.values],
  )
  // 월간은 두 축의 키가 모양이 달라 weekly 를 달로 접은 뒤 비교한다.
  const keys = (values ?? []).flatMap((row) => {
    const code = row.period_code as string
    const key = periodKeyOfCode(code)
    if (key === null) return []
    if (tab === 'weekly') return code.startsWith('W') ? [key] : []
    return [key.slice(0, 7)]
  })
  const candidates = keys.filter((key) => (direction === 'prev' ? key < periodKey : key > periodKey)).sort()
  return (direction === 'prev' ? candidates.at(-1) : candidates[0]) ?? null
}

/**
 * 월간 기록의 **처치일**들. 중복 없이, 날짜를 모르는 기록은 빼고 준다.
 *
 * 주간 화살표가 이 값으로 월간 처치가 선 주를 찾는다. 월간 기록의 `period_key` 는 달이라
 * 주간 키 비교에 안 걸리고, 그대로 두면 화살표가 못 여는 주에 그 금액이 갇힌다.
 */
export async function getMonthlyDefeatDates(ocids: string[], startWeekKey?: string | null): Promise<string[]> {
  if (ocids.length === 0) {
    return []
  }

  const db = await getBossProfitDb()
  const visible = visiblePeriodsSql(startWeekKey)
  const { values } = await db.query(
    `SELECT DISTINCT cleared_date FROM boss_profit_entries
      WHERE ocid IN (${placeholders(ocids)}) AND period_code LIKE 'M%' AND cleared_date IS NOT NULL${visible.sql}`,
    [...ocids, ...visible.values],
  )

  const dates = (values ?? [])
    .map((row) => (row as Record<string, unknown>).cleared_date)
    .filter((date): date is string => typeof date === 'string')
  return startWeekKey == null ? dates : [...new Set(dates.map((date) => shownDefeatedOn(date, startWeekKey) as string))]
}

/** 처치 기록 한 행을 식별하는 키(금액·파티원 수 없음). */
export interface BossProfitRecordKey {
  ocid: string
  bossKey: string
  difficulty: string
  periodKey: string
}

/**
 * 이 캐릭터들의 전 기간 수익 기록 키.
 *
 * 드롭 히스토리는 "그 난이도에서 획득 불가한 기록"을 표시 단계에서 거르는데, **처치 난이도가 확정된
 * 조합에만** 걸어야 한다. 확정 전 행에 걸면 익스트림으로 등록해두고 하드를 잡은 경우처럼 나중에
 * 이관되어 살아남을 기록을 미리 숨긴다. 이 테이블에 행이 있다는 것이 곧 그
 * 확정이므로(처치한 기간만 'cleared' 다) 키만 알면 된다.
 */
export async function getAllBossProfitRecordKeys(ocids: string[]): Promise<BossProfitRecordKey[]> {
  if (ocids.length === 0) {
    return []
  }

  const db = await getBossProfitDb()
  const { values } = await db.query(
    `SELECT ocid, boss_difficulty_id, period_code FROM boss_profit_entries WHERE ${CLEARED} AND ocid IN (${placeholders(ocids)})`,
    [...ocids],
  )

  return (values ?? []).flatMap((row) => recordKeyOf(row) ?? [])
}

/**
 * 날짜가 붙은 수익 기록. **가계부 캘린더가 읽는 모양**.
 *
 * `BossProfitRecord` 를 안 쓰는 이유는 필요한 칸이 다르기 때문이다. 캘린더는 누가 · 무엇을 ·
 * 며칟날 · 얼마 만 쓰고 파티원 수·정가·월드는 안 본다. 그리고 `defeated_date IS NOT NULL` 로 걸러
 * 읽으므로 **여기서 그 칸은 nullable 이 아니다**. 화면이 모름 분기를 들 필요가 없다.
 */
export interface DatedBossProfitRecord {
  ocid: string
  bossKey: string
  /** 보스 이름. 읽을 때 key 로 찾는다. */
  boss: string
  difficulty: string
  periodKey: string
  payoutMeso: number
  defeatedOn: string
  /** 분배 방식 `제외` */
  crystalExcluded: boolean
  /** 주간 결정석 판매 한도를 넘긴 처치. `payoutMeso` 는 0 으로 온다 */
  overCrystalLimit: boolean
}

/**
 * 이 날짜 범위(**두 끝 포함**)에 잡은 것으로 **밝혀진** 기록.
 *
 * 날짜를 모르는 기록(`defeated_date IS NULL`)은 **안 나온다.** 그것을 어느 칸에 얹으면 그 순간
 * 거짓 날짜가 되기 때문이다. 주간 보기에서는 `period_key` 로 제자리에 서므로
 * 잃는 것은 월간 칸뿐이다.
 */

export async function getDatedBossProfitRecords(
  ocids: string[],
  fromDateKey: string,
  toDateKey: string,
  startWeekKey?: string | null,
): Promise<DatedBossProfitRecord[]> {
  if (ocids.length === 0) {
    return []
  }

  const db = await getBossProfitDb()
  const visible = visiblePeriodsSql(startWeekKey)
  // 시작 주 목요일 앞에 잡은 그 달의 월간 보스는 그 목요일 칸에 서야 해서 옮긴 날짜로 거른다.
  const shown = startWeekKey == null ? 'cleared_date' : 'MAX(cleared_date, ?)'
  const { values } = await db.query(
    `${RECORD_SELECT}
      WHERE ocid IN (${placeholders(ocids)})
        AND cleared_date IS NOT NULL${visible.sql}
        AND ${shown} BETWEEN ? AND ?`,
    [...ocids, ...visible.values, ...(startWeekKey == null ? [] : [startWeekKey]), fromDateKey, toDateKey],
  )

  return recordsOf(values, startWeekKey).map((record) => ({
    ocid: record.ocid,
    bossKey: record.bossKey,
    boss: record.boss,
    difficulty: record.difficulty,
    periodKey: record.periodKey,
    payoutMeso: record.payoutMeso,
    defeatedOn: record.defeatedOn as string,
    crystalExcluded: record.crystalExcluded === true,
    overCrystalLimit: record.overCrystalLimit === true,
  }))
}

/** 아직 날짜를 모르는 기록. **캐낼 대상**이다. */
export interface UndatedBossProfitRecord {
  ocid: string
  bossKey: string
  boss: string
  difficulty: string
  cycle: BossCycle
  periodKey: string
}

/**
 * 이 기간들 안에서 아직 날짜를 모르는 기록.
 *
 * **기간을 반드시 받는다.** 걸지 않으면 영영 캘 수 없는 옛 기록 까지 끌어와 매번 훑게 되는데,
 * 캘 수 있는 범위는 조회 창(오늘−13)이 이미 정한다. 호출부가 그 창에서 기간을
 * 만들어 넘긴다.
 */
export async function getUndatedBossProfitRecords(
  ocids: string[],
  periodKeys: string[],
): Promise<UndatedBossProfitRecord[]> {
  const codes = periodCodesOf(periodKeys)
  if (ocids.length === 0 || codes.length === 0) {
    return []
  }

  const db = await getBossProfitDb()
  const { values } = await db.query(
    `SELECT ocid, boss_difficulty_id, period_code FROM boss_profit_entries
      WHERE ${CLEARED} AND ocid IN (${placeholders(ocids)}) AND period_code IN (${placeholders(codes)}) AND cleared_date IS NULL`,
    [...ocids, ...codes],
  )

  return (values ?? []).flatMap((row) => {
    const key = entryKeyOf(row)
    if (key === null) return []
    return [{ ocid: row.ocid as string, bossKey: key.bossKey, boss: bossNameOf(key.bossKey, key.bossKey), difficulty: key.difficulty, cycle: key.cycle, periodKey: key.periodKey }]
  })
}

/**
 * 이 ocid 의 **주기별 가장 이른 기간 키**. 기록이 없는 주기는 안 든다.
 *
 * 월드 리프로 새로 생긴 ocid 는 리프 전 날짜를 못 불러 그 앞 기간 기록을 가질 수 없다. 그래서 이
 * 값이 리프한 주와 그 달이다. 주간 `YYYY-MM-DD` · 월간 `YYYY-MM` 은 문자열 순서가 날짜 순서다.
 */
export async function getEarliestBossProfitPeriodKeys(
  ocid: string,
): Promise<Partial<Record<BossCycle, string>>> {
  const db = await getBossProfitDb()
  // 기간 값은 같은 주기 안에서 글자 차례가 날짜 차례다.
  const { values } = await db.query(
    `SELECT MIN(period_code) AS period_code FROM boss_profit_entries WHERE ${CLEARED} AND ocid = ? GROUP BY substr(period_code, 1, 1)`,
    [ocid],
  )
  const earliest: Partial<Record<BossCycle, string>> = {}
  for (const row of values ?? []) {
    const code = row.period_code as string
    const key = periodKeyOfCode(code)
    if (key !== null) earliest[code.startsWith('M') ? 'monthly' : 'weekly'] = key
  }
  return earliest
}

/** 처치 기록이 적는 칸. 처치 전 줄에 옛 처치를 옮겨 적을 때 이 칸을 모두 옮긴다. */
const CLEAR_COLUMNS = [
  'world_id',
  'crystal_price_meso',
  'crystal_received_meso',
  ...SPLIT_COLUMN_NAMES,
  'cleared_date',
  'clear_recorded_by',
  'over_crystal_sale_limit',
]

const DROP_COLUMNS = [
  'item_id',
  'category',
  'price_status',
  'sale_price_meso',
  'sale_received_meso',
  'priced_at',
  'sale_fee_percent',
  'sale_fee_follows_mvp_grade',
  ...SPLIT_COLUMN_NAMES,
  'created_at',
  'updated_at',
].join(', ')

/**
 * 두 ocid 에 같은 보스 난이도 · 기간의 줄이 있고 한쪽이 처치 전이면 새 줄 하나로 합친다. 합친 수를 돌려준다.
 *
 * 옛 줄만 처치했으면 그 처치를 새 줄에 옮겨 적고, 새 줄에 없는 드롭을 더한 뒤 옛 줄을 지운다. 새 줄을 지우고 옛 줄을 옮기면
 * 안 된다. 서버가 옮긴 줄을 먼저 받으면 중복으로 거절하고, 기기는 거절된 처치 기록을 지운다. 드롭도 같은 까닭으로 새 id 로 적는다.
 */
async function mergeUnclearedEntries(db: SqliteDbConnection, fromOcid: string, toOcid: string): Promise<number> {
  const { values } = await db.query(
    `SELECT src.id AS from_id, dst.id AS to_id, src.clear_recorded_by IS NOT NULL AS from_cleared
       FROM boss_profit_entries src
       JOIN boss_profit_entries dst
         ON dst.ocid = ? AND dst.boss_difficulty_id = src.boss_difficulty_id AND dst.period_code = src.period_code
      WHERE src.ocid = ? AND (src.clear_recorded_by IS NULL OR dst.clear_recorded_by IS NULL)`,
    [toOcid, fromOcid],
  )
  const pairs = values ?? []
  for (const { from_id: fromId, to_id: toId, from_cleared: fromCleared } of pairs) {
    if (fromCleared === 1) {
      await db.run(
        `UPDATE boss_profit_entries SET (${CLEAR_COLUMNS.join(', ')}, updated_at) =
           (SELECT ${CLEAR_COLUMNS.join(', ')}, updated_at FROM boss_profit_entries WHERE id = ?)
          WHERE id = ?`,
        [fromId, toId],
      )
    }
    await db.run(
      `INSERT INTO boss_drops (id, profit_entry_id, ${DROP_COLUMNS})
       SELECT ${NEW_UUID_SQL}, ?, ${DROP_COLUMNS} FROM boss_drops
        WHERE profit_entry_id = ? AND item_id NOT IN (SELECT item_id FROM boss_drops WHERE profit_entry_id = ?)`,
      [toId, fromId, toId],
    )
    await db.run('DELETE FROM boss_drops WHERE profit_entry_id = ?', [fromId])
    await db.run('DELETE FROM boss_profit_entries WHERE id = ?', [fromId])
  }
  return pairs.length
}

/**
 * 월드 리프한 캐릭터의 보스 기록을 새 ocid 로 옮긴다. 옮긴 수익 건 수를 돌려준다.
 *
 * 새 캐릭터에 같은 보스 난이도 설정이 없으면 옛 설정도 따라간다. 있으면 리프 뒤에 고른 새 것을 둔다. 같은 기간에 둘 다 처치
 * 기록이 있으면 옮기지 않는다. 리프 중복 정리가 짝을 짓지 않은 기간이라 어느 쪽이 맞는지 모른다. 한쪽이 처치 전 줄이면 새 줄
 * 하나로 합친다. 수익 건의 월드는 그대로라 리프 전 월드로 센다. 드롭은 수익 건을 따라간다.
 */
export async function moveBossRecordsToOcid(fromOcid: string, toOcid: string): Promise<number> {
  const db = await getBossProfitDb()
  const moved = await inTransaction(db, async () => {
    const free = `ocid = ? AND NOT EXISTS (
      SELECT 1 FROM boss_profit_entries dst
       WHERE dst.ocid = ? AND dst.boss_difficulty_id = boss_profit_entries.boss_difficulty_id
         AND dst.period_code = boss_profit_entries.period_code)`
    const { values } = await db.query(`SELECT COUNT(*) AS n FROM boss_profit_entries WHERE ${free}`, [fromOcid, toOcid])
    const freeCount = Number(values?.[0]?.n ?? 0)
    if (freeCount > 0) await db.run(`UPDATE boss_profit_entries SET ocid = ? WHERE ${free}`, [toOcid, fromOcid, toOcid])
    const count = freeCount + (await mergeUnclearedEntries(db, fromOcid, toOcid))
    await db.run(
      `UPDATE boss_split_settings SET ocid = ?
        WHERE ocid = ? AND NOT EXISTS (
          SELECT 1 FROM boss_split_settings dst WHERE dst.ocid = ? AND dst.boss_difficulty_id = boss_split_settings.boss_difficulty_id)`,
      [toOcid, fromOcid, toOcid],
    )
    return count
  })
  if (moved > 0) {
    bumpRecordsRevision()
    bumpBossDropRecordsRevision()
  }
  return moved
}

/**
 * 처치 한 줄을 걷는다. 드롭이 남아 있으면 수익 건은 남기고 처치 칸과 분배 칸을 비운다. 그 기간은 보스 관리
 * 설정을 따른다. 처치 전에 그 기간만 고쳐 둔 값은 처치할 때 덮여 돌아오지 않는다.
 *
 * 짝인 드롭은 안 건드리므로 부르는 쪽이 먼저 옮기거나 지운다.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장의 트랜잭션 안에서 쓰고 서버가 받은 뒤에 확정됨
 */
export async function deleteBossProfitRecord(key: BossProfitRecordKey, session?: SaveSession): Promise<void> {
  await inRecordTransaction(session, async (db) => {
    const { values } = await db.query(
      `SELECT id FROM boss_profit_entries WHERE ${CLEARED} AND ${ENTRY_KEY_WHERE}`,
      entryKeyValues(key),
    )
    const entryId = (values ?? [])[0]?.id as string | undefined
    if (entryId !== undefined) {
      await db.run(UNCLEAR_SQL, [...NO_SPLIT_VALUES, entryId])
      await deleteEntryIfEmpty(db, entryId)
    }
  })
  bumpRecordsRevision()
}

/**
 * 캐낸 날짜를 박는 쓰기. **upsert 를 안 탄다**.
 *
 * `upsertBossProfitRecord` 는 이 칸을 아예 안 적는다(INSERT 목록에도 `DO UPDATE SET` 에도 없다).
 * 그래서 자동 기록이 몇 번을 다시 돌아도 캐 놓은 날짜를 지우지 못한다. `world` 가 `COALESCE` 로
 * 지키는 것과 같은 보호를, 여기서는 **적지 않는 것**으로 얻는다.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장의 트랜잭션 안에서 쓰고 서버가 받은 뒤에 확정됨
 */
export async function setBossProfitDefeatedOn(
  key: BossProfitRecordKey,
  defeatedOn: string,
  session?: SaveSession,
): Promise<void> {
  await inRecordTransaction(session, (db) =>
    db.run(`UPDATE boss_profit_entries SET cleared_date = ? WHERE ${CLEARED} AND id = ${ENTRY_ID_OF_KEY}`, [
      defeatedOn,
      ...entryKeyValues(key),
    ]),
  )
  bumpRecordsRevision()
}


/**
 * 이 날로 적힌 자동 처치의 잡은 날을 비운다. 기록 시작일을 앞당긴 뒤 옛 시작 주 목요일로 적힌 기록을 다시 캐게 하는 쓰기. 사용자가 적은
 * 직접 완료의 날짜는 두고, 비운 기록은 다음 처치 날짜 찾기가 캔다.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장의 트랜잭션 안에서 쓰고 서버가 받은 뒤에 확정됨
 */
export async function clearAutoBossProfitDefeatDatesOn(dateKey: string, session?: SaveSession): Promise<void> {
  await inRecordTransaction(session, (db) =>
    db.run(`UPDATE boss_profit_entries SET cleared_date = NULL WHERE clear_recorded_by = 'auto' AND cleared_date = ?`, [dateKey]),
  )
  bumpRecordsRevision()
}

/**
 * 사용자가 적은 완료를 **동기화가 쓴 것으로 내린다**. 표식만 걷고 값은 한 칸도 안 건드린다.
 *
 * 넥슨이 같은 난이도 완료를 뒤늦게 주면 그 기록은 더 이상 **사용자만 아는 것** 이 아니다. 날짜 ·
 * 파티 인원 · 금액을 그대로 두는 것은 사용자가 적은 값이 더 정확하기 때문이다(사용자 지정).
 *
 * 이미 `auto` 인 행에는 아무 일도 안 일어난다(`WHERE source = 'manual'`).
 */
export async function markBossProfitRecordAuto(key: BossProfitRecordKey): Promise<void> {
  const db = await getBossProfitDb()
  await inTransaction(db, () =>
    db.run(
      `UPDATE boss_profit_entries SET clear_recorded_by = 'auto' WHERE clear_recorded_by = 'manual' AND id = ${ENTRY_ID_OF_KEY}`,
      entryKeyValues(key),
    ),
  )
  // 바꾼 행이 없어도 판을 올린다. 포트의 `run` 이 바뀐 행 수를 안 돌려줘 물어볼 길이 없고, 판의
  // 뜻은 **이 표가 바뀌었을 수 있다** 라 한 번 더 읽는 쪽이 안전하다.
  bumpRecordsRevision()
}

/**
 * 이 (캐릭터, 보스, 기간)에 **난이도를 안 가리고** 기록이 있나.
 *
 * 한 주에 한 보스를 두 난이도로 잡을 수 없다는 게임 규칙이라(사용자 확인) 난이도가 다른 기록이
 * 한 줄 더 써지면 같은 처치를 두 번 세게 된다. 기록을 쓰는 두 자리가 이것을 먼저 묻는다.
 */
export async function hasBossProfitRecordInPeriod(
  ocid: string,
  bossKey: string,
  periodKey: string,
): Promise<boolean> {
  const difficultyIds = supportedDifficultiesOf(bossKey).flatMap((difficulty) => bossDifficultyIdOf(bossKey, difficulty) ?? [])
  if (difficultyIds.length === 0) return false
  const db = await getBossProfitDb()
  const { values } = await db.query(
    `SELECT 1 FROM boss_profit_entries
      WHERE ${CLEARED} AND ocid = ? AND boss_difficulty_id IN (${placeholders(difficultyIds)}) AND period_code = ? LIMIT 1`,
    [ocid, ...difficultyIds, periodCodeFor(periodKey)],
  )
  return (values ?? []).length > 0
}

/** 직접 적은 완료 한 줄의 신원. 표시 판정이 `bossKey|difficulty` 로 접어 쓴다. */
export interface ManualBossProfitRecordKey {
  ocid: string
  bossKey: string
  difficulty: string
  periodKey: string
}

/**
 * 사용자가 직접 적은 완료의 키만 읽는다. **금액·파티원 수는 안 읽는다.**
 *
 * 스케줄러 화면과 today 는 완료 여부만 알면 되고, 그 둘이 기록 전체를 들면 화면이 안 쓰는 값을
 * 기간마다 나른다. 보스 수익은 어차피 기록 전체를 따로 읽는다.
 */
export async function getManualBossProfitRecordKeys(
  ocids: string[],
  periodKeys: string[],
): Promise<ManualBossProfitRecordKey[]> {
  const codes = periodCodesOf(periodKeys)
  if (ocids.length === 0 || codes.length === 0) {
    return []
  }

  const db = await getBossProfitDb()
  const { values } = await db.query(
    `SELECT ocid, boss_difficulty_id, period_code FROM boss_profit_entries
      WHERE ocid IN (${placeholders(ocids)}) AND period_code IN (${placeholders(codes)}) AND clear_recorded_by = 'manual'`,
    [...ocids, ...codes],
  )

  return (values ?? []).flatMap((row) => recordKeyOf(row) ?? [])
}
