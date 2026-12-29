/**
 * 서버로 올릴 기록을 담는 대기 표(`server_sync_queue`). 기록 표의 트리거와 Preferences 기록의 저장 함수가 넣는다.
 *
 * **값을 담지 않는다.** 서버 표 이름과 기록 id 만 담고 보낼 때 원본의 지금 값을 읽는다. 담으면 그 사이에 또 고친 경우 중간 값이
 * 서버로 간다. **올리기 · 지우기를 적지 않는다.** 원본이 있으면 올리기이고 없으면 지우기다.
 *
 * @see docs/foundation/server-sync.md `대기 표에 넣기`
 */
import { notifyAfterBatch } from './record-revision-batch'
import type { SaveSession } from './save-session'
import { getBossProfitDb } from './sqlite/db'
import { inTransaction } from './sqlite/transaction'
import { NEW_UUID_SQL } from './sqlite/uuid'
import type { SqliteDbConnection } from './ports'

/** 몇 번까지 시도하나. 안 버리면 못 보내는 건이 영원히 재시도된다. */
export const MAX_SYNC_ATTEMPTS = 5

/** 동기화의 서버 표 이름. 서버 `SYNC_TABLE_NAMES` 와 같은 글자 · 같은 차례다. 올리기가 이 차례로 묶는다. */
export const SERVER_SYNC_TABLES = [
  'characterWorldLeaps',
  'inventoryItems',
  'cashbookEntries',
  'bossProfitEntries',
  'bossDrops',
  'bossSplitSettings',
  'enhancementTotals',
  'enhancementSettledDays',
  'rememberedLevels',
  'mvpGradeHistory',
  'manualTrackedItems',
  'sharedContentProgress',
  'mapleIdNames',
  'trackedCharacters',
  'representativeCharacterMotions',
  'accountSettings',
  'bottomBarSubPageOrders',
  'parties',
  'partyAppointments',
  'bossProfitCalculatorRecords',
] as const

export type ServerSyncTable = (typeof SERVER_SYNC_TABLES)[number]

/** 보낼 것 하나. */
export interface SyncQueueEntry {
  id: string
  /** 서버 표 이름 */
  recordType: string
  /** 기록 id. id 가 없는 Preferences 항목은 `표 이름:유일 기준의 값` 이다 */
  recordId: string
  /** 응답을 받은 횟수. 네트워크가 없던 회차는 안 센다. */
  attempts: number
  lastError: string | null
  createdAt: string
}

const writeListeners = new Set<() => void>()

/** 구독자를 부르는 함수. `notifyAfterBatch` 가 같은 함수로 알아봐 반복 끝에 한 번만 부르도록 모듈에 하나만 둔다. */
function notifyWriteListeners(): void {
  for (const listener of writeListeners) listener()
}

/**
 * 서버로 올리는 기록을 쓴 저장 함수가 부른다. 반복 쓰기(`batchRecordWrites`) 안이면 반복이 끝날 때 한 번 알린다. 셸이 이 알림으로
 * 회차를 깨워 입력 직후에 올린다. 판을 올리는 저장 함수는 판 알림으로 대신한다.
 */
export function noteRecordsWritten(): void {
  notifyAfterBatch(notifyWriteListeners)
}

/** 기록을 쓸 때 부를 함수를 건다. 풀 함수를 돌려준다. */
export function subscribeRecordsWritten(listener: () => void): () => void {
  writeListeners.add(listener)
  return () => {
    writeListeners.delete(listener)
  }
}

/**
 * 표에 든 것 전부. 넣은 차례(rowid)다. 한 밀리초 안에 여러 줄이 들어가 시각으로는 차례를 가를 수 없다.
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결. 없으면 기기 DB 의 연결
 */
export async function listServerSyncQueue(db?: SqliteDbConnection): Promise<SyncQueueEntry[]> {
  const { values } = await (db ?? (await getBossProfitDb())).query(
    `SELECT id, record_type, record_id, attempts, last_error, created_at FROM server_sync_queue ORDER BY rowid`,
  )

  return (values ?? []).map((row) => ({
    id: row.id as string,
    recordType: row.record_type as string,
    recordId: row.record_id as string,
    attempts: Number(row.attempts),
    lastError: (row.last_error as string | null) ?? null,
    createdAt: row.created_at as string,
  }))
}

/**
 * 응답을 받았고 거절이었다. 횟수를 하나 올린다.
 *
 * **응답을 받은 뒤에 적는 것이 계약이다.** 미리 적어 두고 성공하면 되돌리는 모양으로 짜면, 훑는 중에 앱이 꺼졌을 때 그 되돌리기가
 * 못 돌아 한 번 켰다 끈 것이 시도로 남는다.
 */
export async function countServerSyncAttempt(recordId: string, lastError: string): Promise<void> {
  const db = await getBossProfitDb()
  await db.run(`UPDATE server_sync_queue SET attempts = attempts + 1, last_error = ? WHERE record_id = ?`, [lastError, recordId])
}

/** 그 기록의 대기 줄이 있나. 받기가 아직 못 올린 기기 값을 덮지 않으려고 본다. */
export async function isServerSyncQueued(recordId: string): Promise<boolean> {
  return (await serverSyncQueuedAt(recordId)) !== null
}

/** 그 기록의 대기 줄을 넣은 시각. 그 기록이 마지막으로 바뀐 시각이다. 대기 줄이 없으면 `null` 이다. */
export async function serverSyncQueuedAt(recordId: string): Promise<string | null> {
  const db = await getBossProfitDb()
  const { values } = await db.query(`SELECT created_at FROM server_sync_queue WHERE record_id = ?`, [recordId])
  const found = values?.[0]?.created_at
  return typeof found === 'string' ? found : null
}

/** 보냈거나 포기했다. */
export async function removeServerSync(recordId: string): Promise<void> {
  const db = await getBossProfitDb()
  await db.run(`DELETE FROM server_sync_queue WHERE record_id = ?`, [recordId])
}

/** 트리거가 넣은 시각으로 적는 값. 1/1000초까지다 */
const TRIGGER_NOW_SQL = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
/** 넣은 시각이 지나기를 기다려 보는 횟수. 기기 시계를 뒤로 돌린 기기는 지나지 않는다 */
const QUEUE_TIME_TRIES = 5

/**
 * 대기 줄마다 넣은 시각. 손으로 적는 저장이 쓰기 전에 읽어 두고, 쓴 뒤의 목록과 견주어 자기가 넣거나 고친 줄을 가린다. 트리거는 있는
 * 줄의 넣은 시각을 지금으로 고친다.
 *
 * 가장 늦은 넣은 시각이 지난 뒤에 돌려준다. 같은 1/1000초에 고친 줄은 넣은 시각이 그대로라 가릴 수 없다.
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결
 */
export async function serverSyncQueueTimes(db: SqliteDbConnection): Promise<Map<string, string>> {
  for (let tries = 1; ; tries += 1) {
    const { values } = await db.query(`SELECT record_id, created_at, ${TRIGGER_NOW_SQL} AS now FROM server_sync_queue`)
    const rows = values ?? []
    if (tries >= QUEUE_TIME_TRIES || rows.every((row) => (row.created_at as string) < (row.now as string))) {
      return new Map(rows.map((row) => [row.record_id as string, row.created_at as string]))
    }
    await new Promise((resolve) => setTimeout(resolve, 1))
  }
}

/**
 * 서버가 받은 기록들의 대기 줄을 지우는 쓰기.
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결
 */
export async function removeServerSyncRecords(db: SqliteDbConnection, recordIds: readonly string[]): Promise<void> {
  for (const recordId of recordIds) await db.run('DELETE FROM server_sync_queue WHERE record_id = ?', [recordId])
}

/**
 * 올리기가 목록을 읽은 뒤로 바뀌지 않은 대기 줄을 지우는 쓰기. 기록이 바뀌면 넣은 시각이 지금으로 고쳐져서, 시각이 달라진 줄은 남아 다음
 * 회차에 다시 올라감. 견주기와 지우기를 나누면 그 사이에 고친 값이 올라가지 않음
 *
 * @param createdAt 목록을 읽을 때의 넣은 시각
 */
export async function removeUntouchedServerSync(recordId: string, createdAt: string): Promise<void> {
  const db = await getBossProfitDb()
  await db.run(`DELETE FROM server_sync_queue WHERE record_id = ? AND created_at = ?`, [recordId, createdAt])
}

/** 그 서버 표의 대기 줄을 모두 지운다. 로그인이 추적 목록을 비울 때 부른다. */
export async function removeServerSyncTable(table: ServerSyncTable): Promise<void> {
  const db = await getBossProfitDb()
  await db.run(`DELETE FROM server_sync_queue WHERE record_type = ?`, [table])
}

/**
 * 트리거가 대기 표에 넣지 않는 동안 도는 일. 받은 줄을 넣거나 올리기의 결과로 기기 줄을 고칠 때 쓴다.
 *
 * 한 트랜잭션 안에서 `server_sync_pause` 에 줄을 넣고 끝나면 뺀다. 앱이 그 사이에 꺼지면 줄도 함께 되돌아간다. 기록 표에 쓰는 다른
 * 저장은 이 트랜잭션이 끝나기를 기다리므로 짧은 일에만 쓴다.
 *
 * @example await withServerSyncPaused((db) => db.run('UPDATE boss_drops SET profit_entry_id = ? WHERE profit_entry_id = ?', [to, from]))
 */
export async function withServerSyncPaused<T>(work: (db: SqliteDbConnection) => Promise<T>): Promise<T> {
  const db = await getBossProfitDb()
  return inTransaction(db, () => pausingServerSync(db, () => work(db)))
}

/**
 * 트리거가 대기 표에 넣지 않는 동안 도는 일. 이미 트랜잭션을 연 쪽이 쓴다. 손으로 적는 저장이 자기 트랜잭션 안에서 기기 줄의 id 를
 * 서버 id 로 바꿀 때다.
 *
 * 일이 던져도 멈춤 줄을 뺀다. 부르는 쪽이 그 오류를 삼키고 트랜잭션을 확정하면 멈춤 줄도 확정되어, 그 뒤의 기록이 대기 표에 들지
 * 않는다.
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결
 */
export async function pausingServerSync<T>(db: SqliteDbConnection, work: () => Promise<T>): Promise<T> {
  await db.run(`INSERT INTO server_sync_pause (started_at) VALUES (?)`, [new Date().toISOString()])
  try {
    return await work()
  } finally {
    await db.run(`DELETE FROM server_sync_pause`)
  }
}

/**
 * 그 기록의 대기 줄이 다른 기록의 대기 줄보다 앞이면 맨 뒤로 옮기는 쓰기. 횟수 · 넣은 시각은 그대로. 올리기는 넣은 차례(rowid)로
 * 보내서, 서버가 받는 차례가 정해져야 하는 두 쓰기에 씀. 둘 중 하나라도 대기 줄이 없으면 아무것도 안 함
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결
 */
export async function moveServerSyncAfter(db: SqliteDbConnection, recordId: string, afterRecordId: string): Promise<void> {
  const { values } = await db.query('SELECT rowid AS seq, * FROM server_sync_queue WHERE record_id IN (?, ?)', [recordId, afterRecordId])
  const rows = new Map((values ?? []).map((row) => [row.record_id as string, row]))
  const mine = rows.get(recordId)
  const other = rows.get(afterRecordId)
  if (mine === undefined || other === undefined || Number(mine.seq) > Number(other.seq)) return
  await db.run('DELETE FROM server_sync_queue WHERE record_id = ?', [recordId])
  await db.run('INSERT INTO server_sync_queue (id, record_type, record_id, attempts, last_error, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    mine.id,
    mine.record_type,
    mine.record_id,
    mine.attempts,
    mine.last_error ?? null,
    mine.created_at,
  ])
}

/**
 * id 가 없는 Preferences 항목의 대기 줄 id. 유일 기준의 값을 `/` 로 잇는다. 기록 id 는 uuid 라 이 글자와 겹치지 않는다.
 *
 * @example preferenceRecordIdOf('manualTrackedItems', [ocid, 'weekly', contentId])
 */
export function preferenceRecordIdOf(table: ServerSyncTable, parts: readonly string[]): string {
  return `${table}:${parts.join('/')}`
}

/** 대기 줄 id 에서 유일 기준의 값. 그 표의 글자가 아니면 `null` 이다. */
export function partsOfPreferenceRecordId(table: ServerSyncTable, recordId: string): string[] | null {
  const prefix = `${table}:`
  return recordId.startsWith(prefix) ? recordId.slice(prefix.length).split('/') : null
}

const ENQUEUE_SQL = `
  INSERT INTO server_sync_queue (id, record_type, record_id, created_at)
  SELECT ${NEW_UUID_SQL}, ?, ?, ?
   WHERE NOT EXISTS (SELECT 1 FROM server_sync_queue WHERE record_id = ?)
`

/** 이미 있는 대기 줄의 넣은 시각을 고친다. 넣은 시각이 처음 올리기를 가르는 값이라, 고친 항목은 사용자가 친 값으로 다룬다. */
const TOUCH_SQL = `UPDATE server_sync_queue SET created_at = ? WHERE record_id = ?`

/**
 * Preferences 기록의 대기 줄을 넣는 쓰기. 대기 줄이 이미 있으면 넣은 시각만 지금으로 고치고 횟수는 둔다.
 *
 * @param db 부르는 쪽의 트랜잭션 안의 연결
 */
export async function enqueuePreferenceRecords(db: SqliteDbConnection, table: ServerSyncTable, recordIds: readonly string[]): Promise<void> {
  const now = new Date().toISOString()
  for (const recordId of recordIds) {
    await db.run(ENQUEUE_SQL, [table, recordId, now, recordId])
    await db.run(TOUCH_SQL, [now, recordId])
  }
}

/**
 * Preferences 에 든 기록을 바꾼 저장이 부른다. 앞 값과 새 값에서 달라진 항목을 넣는다. 열쇠는 대기 줄 id 이고 값은 견주기만 한다.
 *
 * 손으로 적는 저장 안이면 대기 표에 넣지 않고 그 저장에 바뀐 항목을 알린다. 그 저장이 서버에 보낸다.
 *
 * 대기 표에 넣지 못해도 던지지 않는다. 기록은 이미 Preferences 에 적혀서, 던지면 화면이 저장하지 못했다고 알린다.
 *
 * 같은 연결의 앞 트랜잭션이 끝난 뒤에 넣는다. 받은 줄을 넣는 트랜잭션 안에서 넣으면 그 트랜잭션이 되돌려질 때 함께 사라진다.
 * 트랜잭션의 일 안에서 부르면 자기 차례를 기다리며 멈춘다.
 *
 * @param before 저장 전의 항목. 없던 항목은 빠진다
 * @param after 저장한 항목. 지운 항목은 빠진다
 */
export async function enqueueChangedPreferenceRecords(
  table: ServerSyncTable,
  before: ReadonlyMap<string, unknown>,
  after: ReadonlyMap<string, unknown>,
  session?: SaveSession,
): Promise<void> {
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter(
    (recordId) => JSON.stringify(before.get(recordId)) !== JSON.stringify(after.get(recordId)),
  )
  if (changed.length === 0) return
  if (session !== undefined) {
    session.notePreferenceRecords(table, changed)
    return
  }
  try {
    const db = await getBossProfitDb()
    await inTransaction(db, () => enqueuePreferenceRecords(db, table, changed))
    noteRecordsWritten()
  } catch {
    // 기록은 이미 저장됐다.
  }
}

/**
 * 처음 동기화가 Preferences 기록을 견주지 않고 넣는다. 이미 대기 줄이 있는 기록은 그 줄을 넣은 시각과 함께 둔다. 동기화를 깨우지 않는다. 부르는 처음
 * 동기화가 곧 올린다.
 *
 * @param createdAt 넣는 줄의 `created_at`. 처음 올리기의 줄을 이 시각으로 가른다
 */
export async function enqueueServerSyncRecords(
  db: SqliteDbConnection,
  records: readonly { table: ServerSyncTable; recordId: string }[],
  createdAt: string,
): Promise<void> {
  for (const record of records) await db.run(ENQUEUE_SQL, [record.table, record.recordId, createdAt, record.recordId])
}

/**
 * 설정 칸 하나를 바꾼 저장이 부른다. 서버가 실은 칸만 고쳐서 칸마다 넣는다.
 *
 * @param column 서버 `account_settings` 의 칸 이름(낙타 표기)
 */
export function enqueueChangedSetting(column: string, before: unknown, after: unknown, session?: SaveSession): Promise<void> {
  const recordId = preferenceRecordIdOf('accountSettings', [column])
  return enqueueChangedPreferenceRecords('accountSettings', new Map([[recordId, before]]), new Map([[recordId, after]]), session)
}
