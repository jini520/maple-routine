/**
 * 동기화의 받기가 받은 줄을 SQLite 기록 표에 넣고 지우는 자리. 서버 칸을 기기 칸으로 바꾸는 일은 기능
 * (`features/server-sync/pull-records.ts`)이 한다.
 *
 * 받은 쪽 하나를 트랜잭션 하나로 넣는다(`withServerSyncPaused`). 트리거가 받은 줄을 대기 표에 넣지 않는다. 줄마다 확정하면 웹의 OPFS
 * 위 SQLite 가 확정마다 파일을 써서 느리다. 줄마다 SAVEPOINT 를 두어 기기 표가 받지 않는 줄만 되돌린다.
 *
 * @see docs/foundation/server-sync.md `받기`
 */
import { clearServerSyncSkippedMapleIds } from './server-sync-skipped'
import { nexonIdHashHex } from '../lib/crypto/nexon-id-hash'
import { cashbookItemTypeIdOf } from '../lib/cashbook/entry-ids'
import type { SqliteDbConnection } from './ports'
import { clearServerSyncOwnerPreferences } from './server-sync-pull-preferences'
import { withServerSyncPaused } from './server-sync-queue'
import { DEVICE_TABLES, REFERENCES, resetServerSyncSettings } from './server-sync-records'
import { manualTrackedContentKey, STORAGE_KEYS } from './keys'
import { preferences } from './ports'
import { getBossProfitDb } from './sqlite/db'
import { NEW_UUID_SQL } from './sqlite/uuid'

type Row = Record<string, unknown>

/** 기록 id 가 있는 SQLite 기록의 서버 표 이름. */
export type PulledSqliteTable =
  | 'characterWorldLeaps'
  | 'inventoryItems'
  | 'cashbookEntries'
  | 'bossProfitEntries'
  | 'bossDrops'
  | 'bossSplitSettings'
  | 'enhancementTotals'
  | 'rememberedLevels'
  | 'mvpGradeHistory'

/** 가계부 기록의 딸린 줄. 칸 이름은 기기 칸이고 id 는 넣을 때 만든다. */
export interface CashbookChildren {
  items: Row[]
  huntInput: Row | null
  transferInput: Row | null
  exchangeInput: Row | null
  fragmentUses: Row[]
  huntCores: Row[]
}

/** 받은 기록 하나. `row` 는 기기 표의 칸이고, 기기만 쓰는 칸은 빠져 있어 있던 값이 남는다. */
export interface PulledSqliteRecord {
  table: PulledSqliteTable
  id: string
  deleted: boolean
  row: Row
  children?: CashbookChildren
}

/** 받은 굳은 날 구간. 서버는 날짜가 이어진 굳은 날을 묶어 싣는다. 서버의 줄 id 는 기기 조회 기록의 id 와 달라 유일 기준으로 가리킨다. */
export interface PulledSettledRange {
  table: 'enhancementSettledDays'
  deleted: boolean
  nexonAccountId: string
  enhancementType: string
  /** 구간의 첫 날 `YYYY-MM-DD` */
  fromDate: string
  /** 구간의 끝 날 `YYYY-MM-DD`. 첫 날과 같을 수 있다 */
  toDate: string
}

/** 기기 표의 유일 기준. 같은 값의 다른 id 줄은 서버 줄로 바꾼다. 가계부 기록은 손으로 적는 기록이라 기록 id 로만 가린다. */
const UNIQUE_COLUMNS: Partial<Record<PulledSqliteTable, readonly string[]>> = {
  characterWorldLeaps: ['previous_ocid'],
  inventoryItems: ['account_id', 'world_id', 'item_id'],
  bossProfitEntries: ['ocid', 'boss_difficulty_id', 'period_code'],
  bossDrops: ['profit_entry_id', 'item_id'],
  bossSplitSettings: ['ocid', 'boss_difficulty_id'],
  enhancementTotals: ['ocid', 'history_date', 'category', 'item_name'],
  rememberedLevels: ['ocid', 'type', 'target_id'],
  mvpGradeHistory: ['account_id', 'from_date'],
}

const CASHBOOK_CHILD_TABLES = [
  'cashbook_entry_items',
  'cashbook_entry_hunt_inputs',
  'cashbook_entry_transfer_inputs',
  'cashbook_entry_exchange_inputs',
  'cashbook_entry_fragment_uses',
  'cashbook_entry_hunt_cores',
] as const

async function isQueued(db: SqliteDbConnection, recordId: string): Promise<boolean> {
  return ((await db.query('SELECT 1 FROM server_sync_queue WHERE record_id = ?', [recordId])).values ?? []).length > 0
}

async function exists(db: SqliteDbConnection, table: string, id: string): Promise<boolean> {
  return ((await db.query(`SELECT 1 FROM ${table} WHERE id = ?`, [id])).values ?? []).length > 0
}

/** 유일 기준이 같고 id 가 다른 기기 줄. 인벤토리는 장비가 아닌 줄만 기준이 있다. 장비는 하나가 한 줄이다. */
async function sameKeyIds(db: SqliteDbConnection, record: PulledSqliteRecord, deviceTable: string): Promise<string[]> {
  const columns = UNIQUE_COLUMNS[record.table]
  if (columns === undefined) return []
  let extra = ''
  const params: unknown[] = columns.map((column) => record.row[column] ?? null)
  if (record.table === 'inventoryItems') {
    const equipment = cashbookItemTypeIdOf('equipment')
    if (record.row.cashbook_item_type_id === equipment) return []
    extra = ' AND cashbook_item_type_id IS NOT ?'
    params.push(equipment)
  }
  const where = columns.map((column) => `${column} = ?`).join(' AND ')
  const { values } = await db.query(`SELECT id FROM ${deviceTable} WHERE ${where} AND id <> ?${extra}`, [
    ...params.slice(0, columns.length),
    record.id,
    ...params.slice(columns.length),
  ])
  return (values ?? []).map((row) => row.id as string)
}

/**
 * 유일 기준이 같은 기기 줄을 서버 줄로 바꾼다. 서버 id 의 줄이 기기에 없으면 그 줄의 id 를 바꾸고, 있으면 그 줄을 지운다. 어느 쪽이든
 * 그 줄을 가리키던 줄은 서버 id 로 옮기고 기기 줄의 대기 줄은 뺀다. 서버의 값이 기기 값을 대신한다.
 */
async function replaceSameKeyRows(db: SqliteDbConnection, record: PulledSqliteRecord, deviceTable: string): Promise<void> {
  let serverRowExists = await exists(db, deviceTable, record.id)
  for (const deviceId of await sameKeyIds(db, record, deviceTable)) {
    if (!serverRowExists) {
      await db.run(`UPDATE ${deviceTable} SET id = ? WHERE id = ?`, [record.id, deviceId])
      for (const reference of REFERENCES[record.table] ?? []) {
        await db.run(`UPDATE ${reference.table} SET ${reference.column} = ? WHERE ${reference.column} = ?`, [record.id, deviceId])
      }
      serverRowExists = true
    } else {
      // 겹치는 줄(같은 수익 건의 같은 아이템 드롭)은 옮기지 않고 지운 줄과 함께 지워진다. 서버의 줄이 같은 받기에 온다.
      for (const reference of REFERENCES[record.table] ?? []) {
        await db.run(`UPDATE OR IGNORE ${reference.table} SET ${reference.column} = ? WHERE ${reference.column} = ?`, [record.id, deviceId])
      }
      await db.run(`DELETE FROM ${deviceTable} WHERE id = ?`, [deviceId])
    }
    await db.run('DELETE FROM server_sync_queue WHERE record_id = ?', [deviceId])
  }
}

async function upsert(db: SqliteDbConnection, table: string, row: Row): Promise<void> {
  const columns = Object.keys(row)
  const updates = columns.filter((column) => column !== 'id').map((column) => `${column} = excluded.${column}`)
  await db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})
     ON CONFLICT(id) DO UPDATE SET ${updates.join(', ')}`,
    columns.map((column) => row[column] ?? null),
  )
}

async function insertChild(db: SqliteDbConnection, table: string, entryId: string, row: Row): Promise<void> {
  const columns = Object.keys(row)
  await db.run(
    `INSERT INTO ${table} (id, entry_id, ${columns.join(', ')}) VALUES (${NEW_UUID_SQL}, ?, ${columns.map(() => '?').join(', ')})`,
    [entryId, ...columns.map((column) => row[column] ?? null)],
  )
}

/** 딸린 줄을 지우고 받은 것으로 다시 넣는다. 서버가 받을 때마다 갈아 끼우는 줄이라 기기도 같다. */
async function replaceCashbookChildren(db: SqliteDbConnection, entryId: string, children: CashbookChildren): Promise<void> {
  for (const table of CASHBOOK_CHILD_TABLES) await db.run(`DELETE FROM ${table} WHERE entry_id = ?`, [entryId])
  for (const item of children.items) {
    const inventoryId = item.inventory_item_id
    // 기기에서 지운 인벤토리 줄이다. 서버도 그 줄을 지우면 품목의 칸을 비운다.
    const keep = typeof inventoryId === 'string' && (await exists(db, 'inventory_items', inventoryId))
    await insertChild(db, 'cashbook_entry_items', entryId, { ...item, inventory_item_id: keep ? inventoryId : null })
  }
  if (children.huntInput !== null) await insertChild(db, 'cashbook_entry_hunt_inputs', entryId, children.huntInput)
  if (children.transferInput !== null) await insertChild(db, 'cashbook_entry_transfer_inputs', entryId, children.transferInput)
  if (children.exchangeInput !== null) await insertChild(db, 'cashbook_entry_exchange_inputs', entryId, children.exchangeInput)
  for (const use of children.fragmentUses) await insertChild(db, 'cashbook_entry_fragment_uses', entryId, use)
  for (const core of children.huntCores) await insertChild(db, 'cashbook_entry_hunt_cores', entryId, core)
}

/** 받은 쪽 하나에 실린, SQLite 에 넣는 줄. */
export type PulledRecord = PulledSqliteRecord | PulledSettledRange

/** 한 줄의 쓰기를 되돌리는 자리. 쪽 하나의 트랜잭션 안에서 줄마다 연다. */
const RECORD_SAVEPOINT = 'pulled_record'

/**
 * 받은 기록 하나를 넣거나 지운다. 넣지 않고 건너뛰면 거짓이다. 대기 표에 같은 기록이 있거나, 드롭이 가리키는 수익 건이 기기에 없는
 * 경우다. 기기 표의 CHECK 에 걸리면 던진다.
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결
 */
async function applySqliteIn(db: SqliteDbConnection, record: PulledSqliteRecord): Promise<boolean> {
  const deviceTable = DEVICE_TABLES[record.table]
  if (deviceTable === undefined) return false
  // 아직 못 올린 기기 값이 다음 올리기로 서버를 덮는다.
  if (await isQueued(db, record.id)) return false
  if (record.deleted) {
    await db.run(`DELETE FROM ${deviceTable} WHERE id = ?`, [record.id])
    return true
  }
  // 기기에서 지운 수익 건이라 그 지우기가 대기 표에 있다.
  if (record.table === 'bossDrops' && !(await exists(db, 'boss_profit_entries', String(record.row.profit_entry_id)))) return false
  // id 를 바꾸는 동안 가리키는 줄이 걸리지 않게 외래키 검사를 트랜잭션 끝으로 미룬다.
  await db.execute('PRAGMA defer_foreign_keys = ON')
  await replaceSameKeyRows(db, record, deviceTable)
  await upsert(db, deviceTable, record.row)
  if (record.children !== undefined) await replaceCashbookChildren(db, record.id, record.children)
  return true
}

/**
 * 받은 굳은 날 구간을 조회 기록에 날마다 적는다. 지운 구간은 그 날들의 조회 기록 줄을 지운다. 굳은 표시만 내리면 커서가 같아 넥슨을
 * 다시 불러도 합계를 다시 적지 않는다. 기기 줄이 대기 표에 있는 날은 건너뛴다. 날마다 문장을 보내지 않고 구간마다 문장 하나로 적는다.
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결
 */
async function applySettledRangeIn(db: SqliteDbConnection, record: PulledSettledRange): Promise<boolean> {
  const owner = [record.nexonAccountId, record.enhancementType]
  if (record.deleted) {
    await db.run(
      `DELETE FROM enhancement_history_checks
        WHERE nexon_account_id = ? AND enhancement_type = ? AND history_date BETWEEN ? AND ?
          AND id NOT IN (SELECT record_id FROM server_sync_queue)`,
      [...owner, record.fromDate, record.toDate],
    )
    return true
  }
  // SELECT 의 WHERE 가 있어야 SQLite 가 ON CONFLICT 를 업서트로 읽는다.
  await db.run(
    `WITH RECURSIVE days(day) AS (
       SELECT ? UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < ?
     )
     INSERT INTO enhancement_history_checks (nexon_account_id, enhancement_type, history_date, settled, checked_at)
     SELECT ?, ?, day, 1, ? FROM days
      WHERE NOT EXISTS (
        SELECT 1 FROM enhancement_history_checks checks JOIN server_sync_queue queue ON queue.record_id = checks.id
         WHERE checks.nexon_account_id = ? AND checks.enhancement_type = ? AND checks.history_date = days.day
      )
     ON CONFLICT(nexon_account_id, enhancement_type, history_date) DO UPDATE SET settled = 1`,
    [record.fromDate, record.toDate, ...owner, new Date().toISOString(), ...owner],
  )
  return true
}

function applyIn(db: SqliteDbConnection, record: PulledRecord): Promise<boolean> {
  return record.table === 'enhancementSettledDays' ? applySettledRangeIn(db, record) : applySqliteIn(db, record)
}

/**
 * 받은 기록 하나를 트랜잭션 하나로 넣거나 지운다. 건너뛰면 거짓이다. 기기 표의 CHECK 나 외래키에 걸리면 던지고 그 줄의 쓰기는 모두
 * 되돌아간다.
 */
export function applyPulledSqliteRecord(record: PulledSqliteRecord): Promise<boolean> {
  return withServerSyncPaused((db) => applySqliteIn(db, record))
}

/** 받은 굳은 날 구간 하나를 트랜잭션 하나로 적거나 지운다. */
export function applyPulledSettledRange(record: PulledSettledRange): Promise<boolean> {
  return withServerSyncPaused((db) => applySettledRangeIn(db, record))
}

/**
 * 받은 쪽 하나의 줄을 받은 차례로 넣거나 지우고, 줄마다 넣었는지를 같은 차례로 돌려준다. 건너뛴 줄과 기기 표가 받지 않는 줄은 거짓이다.
 *
 * 쪽 하나가 트랜잭션 하나다. CHECK 에 걸린 줄은 그 줄의 SAVEPOINT 까지 되돌린다. 미룬 외래키 검사는 확정에서 걸려 쪽 전체가
 * 되돌아가므로, 그때는 줄마다 트랜잭션 하나로 다시 넣어 걸리는 줄만 거짓으로 둔다. 거짓인 줄 때문에 받기를 멈추면 번호가 오르지 않아
 * 같은 줄에서 계속 멈춘다.
 *
 * @example const applied = await applyPulledRecords(records)
 */
export async function applyPulledRecords(records: readonly PulledRecord[]): Promise<boolean[]> {
  if (records.length === 0) return []
  try {
    return await withServerSyncPaused(async (db) => {
      const applied: boolean[] = []
      for (const record of records) {
        await db.execute(`SAVEPOINT ${RECORD_SAVEPOINT}`)
        try {
          applied.push(await applyIn(db, record))
        } catch {
          await db.execute(`ROLLBACK TO ${RECORD_SAVEPOINT}`)
          applied.push(false)
        }
        await db.execute(`RELEASE ${RECORD_SAVEPOINT}`)
      }
      return applied
    })
  } catch {
    const applied: boolean[] = []
    for (const record of records) {
      const one = record.table === 'enhancementSettledDays' ? applyPulledSettledRange(record) : applyPulledSqliteRecord(record)
      applied.push(await one.catch(() => false))
    }
    return applied
  }
}

/** 해시와 원문의 짝. 이 기기가 넥슨 목록에서 본 캐릭터와 메이플 ID 다. */
export interface NexonIdLookup {
  /** ocid 해시 → ocid */
  ocids: Map<string, string>
  /** 메이플 ID 해시 → 메이플 ID */
  mapleIds: Map<string, string>
  /** 메이플 ID → 그 메이플 ID 를 가장 늦게 본 넥슨 계정 id */
  nexonAccountIds: Map<string, string>
}

/** 받기가 해시를 원문으로 바꾸는 짝. `character_accounts` 를 한 번 읽어 해시한다. */
export async function loadNexonIdLookup(): Promise<NexonIdLookup> {
  const db = await getBossProfitDb()
  const { values } = await db.query('SELECT ocid, account_id, nexon_account_id FROM character_accounts ORDER BY last_seen_date')
  const lookup: NexonIdLookup = { ocids: new Map(), mapleIds: new Map(), nexonAccountIds: new Map() }
  const hashed = new Map<string, string>()
  const hashOf = (id: string): string => {
    let hash = hashed.get(id)
    if (hash === undefined) {
      hash = nexonIdHashHex(id)
      hashed.set(id, hash)
    }
    return hash
  }
  for (const row of values ?? []) {
    const ocid = row.ocid as string
    const mapleId = row.account_id as string
    lookup.ocids.set(hashOf(ocid), ocid)
    lookup.mapleIds.set(hashOf(mapleId), mapleId)
    if (typeof row.nexon_account_id === 'string' && row.nexon_account_id !== '') lookup.nexonAccountIds.set(mapleId, row.nexon_account_id)
  }
  return lookup
}

/** 비울 주인. 메이플 ID 는 기기 칸의 값(원문이나 `#` 를 붙인 해시)이다. */
export interface ServerSyncOwners {
  mapleIds: readonly string[]
  /** 참이면 사람의 기록(추적 목록과 대표 · 약속 · 계산기 기록)도 비운다 */
  person: boolean
  /** 참이면 대기 중인 기록도 그 대기 줄과 함께 지운다. 해제한 메이플 ID 처럼 서버가 그 기록을 받지 않을 때만 준다 */
  includeQueued?: boolean
  /**
   * 참이면 다른 사람으로 로그인한 것이라 `#` 로 적은 캐릭터의 기록과 맞추는 설정도 비운다. `#` 의 기록은 앞 신원으로 받은 것이고, 설정을
   * 남기면 새 사람의 기기만 앞 사람의 값을 보인다. 메이플 ID 마다 비울 때는 `#` 캐릭터의 메이플 ID 를 몰라 두고, 설정은 삭제 표식이 없어
   * 놓칠 지우기가 없다
   */
  anotherPerson?: boolean
  /**
   * 참이면 `#` 로 적은 캐릭터의 기록도 비운다. 설정은 그대로 둔다. 메이플 ID 를 모르고 넣은 옛 기록을 한 번 비울 때 준다. `#` 캐릭터는 메이플 ID 를
   * 몰라 함께 비우고, 받기가 처음부터 다시 받아 메이플 ID 를 아는 것만 되돌린다
   */
  unmatchedOcids?: boolean
}

const NOT_QUEUED = 'id NOT IN (SELECT record_id FROM server_sync_queue)'

function placeholders(values: readonly unknown[]): string {
  return values.map(() => '?').join(', ')
}

/** 주인의 줄을 지운다. 대기 중인 줄은 남기거나, `includeQueued` 면 그 대기 줄과 함께 지운다. */
async function deleteOwned(
  db: SqliteDbConnection,
  table: string,
  where: string,
  params: readonly unknown[],
  includeQueued: boolean,
): Promise<void> {
  if (!includeQueued) {
    await db.run(`DELETE FROM ${table} WHERE ${where} AND ${NOT_QUEUED}`, [...params])
    return
  }
  await db.run(`DELETE FROM server_sync_queue WHERE record_id IN (SELECT id FROM ${table} WHERE ${where})`, [...params])
  await db.run(`DELETE FROM ${table} WHERE ${where}`, [...params])
}

/** 캐릭터들의 SQLite 기록을 비운다. 대기 중인 기록은 남기고, 대기 중인 드롭이 가리키는 수익 건도 남긴다. */
async function clearCharacterRecords(db: SqliteDbConnection, ocids: readonly string[], includeQueued: boolean): Promise<void> {
  if (ocids.length === 0) return
  const inOcids = `ocid IN (${placeholders(ocids)})`
  await deleteOwned(db, 'boss_drops', `profit_entry_id IN (SELECT id FROM boss_profit_entries WHERE ${inOcids})`, ocids, includeQueued)
  await deleteOwned(db, 'boss_profit_entries', `${inOcids} AND id NOT IN (SELECT profit_entry_id FROM boss_drops)`, ocids, includeQueued)
  for (const table of CHARACTER_TABLES) await deleteOwned(db, table, inOcids, ocids, includeQueued)
}

/** 수익 건과 드롭 밖에 캐릭터(`ocid`)로 주인을 가리는 기록 표. */
const CHARACTER_TABLES = ['boss_split_settings', 'enhancement_totals', 'remembered_levels', 'character_world_leaps', 'cashbook_entries'] as const

/** 한 메이플 ID 의 SQLite 기록을 비운다. 대기 중인 기록은 남기고, 대기 중인 드롭이 가리키는 수익 건도 남긴다. */
async function clearMapleIdRecords(
  db: SqliteDbConnection,
  mapleId: string,
  ocids: readonly string[],
  nexonAccountIds: readonly string[],
  includeQueued: boolean,
): Promise<void> {
  await clearCharacterRecords(db, ocids, includeQueued)
  for (const table of ['cashbook_entries', 'inventory_items', 'mvp_grade_history']) {
    await deleteOwned(db, table, 'account_id = ?', [mapleId], includeQueued)
  }
  if (nexonAccountIds.length > 0) {
    // 굳지 않은 조회 기록은 서버에 없는 기기의 커서라 남긴다.
    await deleteOwned(
      db,
      'enhancement_history_checks',
      `settled = 1 AND nexon_account_id IN (${placeholders(nexonAccountIds)})`,
      nexonAccountIds,
      includeQueued,
    )
  }
}

/** `#` 로 적은 캐릭터. 받기가 짝을 못 찾은 캐릭터라 어느 메이플 ID 의 것인지 모른다. */
async function unmatchedOcids(db: SqliteDbConnection): Promise<string[]> {
  const { values } = await db.query(
    [...CHARACTER_TABLES, 'boss_profit_entries'].map((table) => `SELECT ocid FROM ${table} WHERE ocid LIKE '#%'`).join(' UNION '),
  )
  const found = new Set((values ?? []).map((row) => row.ocid as string))
  const prefix = manualTrackedContentKey('')
  for (const key of await preferences.keys()) if (key.startsWith(prefix + '#')) found.add(key.slice(prefix.length))
  const motions = await preferences.get(STORAGE_KEYS.figureMotions)
  try {
    const parsed = motions === null ? null : (JSON.parse(motions) as unknown)
    if (typeof parsed === 'object' && parsed !== null) for (const ocid of Object.keys(parsed)) if (ocid.startsWith('#')) found.add(ocid)
  } catch {
    // 깨진 동작은 캐릭터를 알려 주지 않는다.
  }
  return [...found]
}

/**
 * 주인의 기록을 비운다. 받은 지 오래되어 서버가 지운 표식을 놓친 주인을 0 부터 다시 받기 전과, 다른 사람으로 로그인하거나 부계정을
 * 해제할 때 부른다. 대기 표에 남은 기록은 아직 서버에 없는 값이라 남긴다. 지우기는 대기 표에 넣지 않는다.
 */
export async function clearServerSyncOwners(owners: ServerSyncOwners): Promise<void> {
  const db = await getBossProfitDb()
  const ocids: string[] = []
  for (const mapleId of owners.mapleIds) {
    const { values } = await db.query('SELECT DISTINCT ocid, nexon_account_id FROM character_accounts WHERE account_id = ?', [mapleId])
    const mine = [...new Set((values ?? []).map((row) => row.ocid as string))]
    const accounts = [
      ...new Set(
        (values ?? []).flatMap((row) => (typeof row.nexon_account_id === 'string' && row.nexon_account_id !== '' ? [row.nexon_account_id] : [])),
      ),
    ]
    ocids.push(...mine)
    await withServerSyncPaused((paused) => clearMapleIdRecords(paused, mapleId, mine, accounts, owners.includeQueued === true))
  }
  if (owners.anotherPerson === true || owners.unmatchedOcids === true) {
    const marked = await unmatchedOcids(db)
    ocids.push(...marked)
    await withServerSyncPaused((paused) => clearCharacterRecords(paused, marked, owners.includeQueued === true))
  }
  await clearServerSyncOwnerPreferences({ mapleIds: owners.mapleIds, ocids, person: owners.person, includeQueued: owners.includeQueued === true })
  if (owners.anotherPerson === true) {
    await resetServerSyncSettings()
    await clearServerSyncSkippedMapleIds()
  }
}
