/**
 * 손으로 적는 저장 한 번의 기기 쪽. 저장소 함수가 쓴 것을 서버가 받을 때까지 확정하지 않고 쥐고 있다가, 받으면 확정하고 받지 않으면
 * 되돌린다.
 *
 * ```
 * Preferences 기록 쓰기의 줄에 선다
 *   기록 표에 쓰는 저장이면 트랜잭션을 연다. 같은 연결의 다른 쓰기는 이 저장이 끝난 뒤에 돈다
 *     대기 줄마다 넣은 시각을 읽어 둔다
 *     저장소 함수가 쓴다. 트리거가 대기 표에 넣고, Preferences 기록은 쓰지 않고 모아 둔다
 *     넣은 시각이 달라진 대기 줄과 모아 둔 Preferences 기록이 이 저장의 기록이다
 *     부르는 쪽이 그 기록을 서버에 보내고 기다린다. 던지면 되돌린다
 *     서버 id 로 바꾸고 이 저장의 대기 줄을 지운다
 *   모아 둔 Preferences 값을 쓴다
 *   대기 줄을 남길 Preferences 기록을 대기 표에 넣는다
 * ```
 *
 * @see docs/foundation/server-sync.md `손으로 적는 저장`
 */
import { preferences, type SqliteDbConnection } from './ports'
import { stagePreferences, writePreferenceRecords, type SaveSession } from './save-session'
import {
  enqueuePreferenceRecords,
  listServerSyncQueue,
  removeServerSyncRecords,
  SERVER_SYNC_TABLES,
  serverSyncQueueTimes,
  type ServerSyncTable,
} from './server-sync-queue'
import { DEVICE_TABLES, readSavedSource, replaceSavedRecordId, type ServerSyncSource } from './server-sync-records'
import { getBossProfitDb } from './sqlite/db'
import { inTransaction } from './sqlite/transaction'

/** 기록 하나. `recordId` 는 대기 줄 id 다 */
export interface SavedRecordRef {
  table: ServerSyncTable
  recordId: string
}

/** 저장소 함수가 쓰고 난 뒤, 서버에 보내기 전의 저장 */
export interface SaveDraft {
  /** 이 저장이 쓴 기록. 서버 표 차례이고 같은 표는 쓴 차례 */
  records: readonly SavedRecordRef[]
  /** 이 저장이 쓰지 않았고 대기 표에 있는 기록. 대기 줄 id → 표 */
  pending: ReadonlyMap<string, ServerSyncTable>
  /** 기록의 지금 값. 지운 기록은 `null` */
  read(table: ServerSyncTable, recordId: string): Promise<ServerSyncSource | null>
}

/** 서버의 답으로 기기에서 할 일 */
export interface SaveSettlement {
  /** 서버가 받은 기록. 대기 줄을 지운다 */
  sent: readonly SavedRecordRef[]
  /** 보낼 것이 없는 기록. 대기 줄만 지운다 */
  dropped: readonly SavedRecordRef[]
  /** 보내지 않고 기기에 두는 기록. 대기 줄을 남긴다 */
  held: readonly SavedRecordRef[]
  /** 서버가 다른 id 로 남긴 기록. 기기 줄의 id 를 바꾼다 */
  replaced: readonly { table: ServerSyncTable; fromId: string; toId: string }[]
  /** 받은 기록의 대기 줄도 남길지. 답을 기다리는 사이에 동기화가 돌았으면 남겨서, 그 받기가 저장 전의 서버 값으로 덮지 않게 한다 */
  keepQueued: boolean
}

function tableOrder(ref: SavedRecordRef): number {
  return (SERVER_SYNC_TABLES as readonly string[]).indexOf(ref.table)
}

/** 대기 줄을 지우고 id 를 바꾸는 쓰기 */
async function settleQueue(db: SqliteDbConnection, settlement: SaveSettlement): Promise<void> {
  const gone = settlement.keepQueued ? settlement.dropped : [...settlement.sent, ...settlement.dropped]
  await removeServerSyncRecords(
    db,
    gone.map((one) => one.recordId),
  )
  for (const one of settlement.replaced) await replaceSavedRecordId(db, one.table, one.fromId, one.toId)
}

/**
 * 남길 Preferences 기록을 대기 표에 넣는 쓰기. 트리거가 없는 Preferences 기록은 대기 줄이 없다.
 *
 * 모아 둔 값을 Preferences 에 쓴 뒤에 부른다. 먼저 넣으면 값을 쓰기 전에 앱이 꺼졌을 때 다음 올리기가 저장 전의 값을 서버로 보낸다.
 */
async function queueKeptPreferences(settlement: SaveSettlement, noted: ReadonlyMap<string, ServerSyncTable>): Promise<void> {
  const kept = (settlement.keepQueued ? [...settlement.held, ...settlement.sent] : settlement.held).filter((one) => noted.has(one.recordId))
  if (kept.length === 0) return
  const db = await getBossProfitDb()
  await inTransaction(db, async () => {
    for (const one of kept) await enqueuePreferenceRecords(db, one.table, [one.recordId])
  })
}

/**
 * 저장 한 번의 기기 쪽 쓰기. `settle` 이 던지면 저장소 함수가 쓴 것을 모두 되돌리고 그 오류를 던짐
 *
 * @param usesRecordTables 기록 표에 쓰는 저장인지. 아니면 트랜잭션을 열지 않아 답을 기다리는 동안 다른 쓰기를 막지 않음
 * @param write 저장소 함수를 부르는 일. 받은 `session` 을 저장소 함수마다 넘김. 넘기지 않은 저장소 함수가 기록 표에 쓰면 이 저장의
 *   트랜잭션이 끝나기를 기다리며 멈춤
 * @param settle 이 저장의 기록을 서버에 보내고 답을 기다리는 일
 * @example await saveRecords(true, (session) => addInventoryItem(item, now, session), (draft) => send(draft))
 */
export function saveRecords<T>(
  usesRecordTables: boolean,
  write: (session: SaveSession) => Promise<T>,
  settle: (draft: SaveDraft) => Promise<SaveSettlement>,
): Promise<T> {
  return writePreferenceRecords(async () => {
    const staged = stagePreferences(preferences)
    const noted = new Map<string, ServerSyncTable>()
    const reader = await getBossProfitDb()
    let settlement: SaveSettlement | null = null
    const run = async (db: SqliteDbConnection | null): Promise<T> => {
      const queuedBefore = await serverSyncQueueTimes(reader)
      const result = await write({
        db,
        prefs: staged.port,
        notePreferenceRecords: (table, recordIds) => {
          for (const recordId of recordIds) noted.set(recordId, table)
        },
      })
      const queue = await listServerSyncQueue(reader)
      const touched = db === null ? [] : queue.filter((entry) => queuedBefore.get(entry.recordId) !== entry.createdAt)
      const mine = new Set([...touched.map((entry) => entry.recordId), ...noted.keys()])
      settlement = await settle({
        records: [
          ...touched.map((entry) => ({ table: entry.recordType as ServerSyncTable, recordId: entry.recordId })),
          ...[...noted].map(([recordId, table]) => ({ table, recordId })),
        ]
          .map((record, index) => ({ record, index }))
          .sort((a, b) => tableOrder(a.record) - tableOrder(b.record) || a.index - b.index)
          .map(({ record }) => record),
        pending: new Map(
          queue.filter((entry) => !mine.has(entry.recordId)).map((entry) => [entry.recordId, entry.recordType as ServerSyncTable]),
        ),
        read: (table, recordId) => readSavedSource(db, staged.port, table, recordId),
      })
      if (db !== null) await settleQueue(db, settlement)
      return result
    }
    const result = usesRecordTables ? await inTransaction(reader, () => run(reader)) : await run(null)
    await staged.write()
    if (!usesRecordTables) await inTransaction(reader, () => settleQueue(reader, settlement!))
    await queueKeptPreferences(settlement!, noted)
    return result
  })
}

/** 그 표가 기록 표인가. 아니면 Preferences 에 든다. */
export function isRecordTable(table: ServerSyncTable): boolean {
  return DEVICE_TABLES[table] !== undefined
}
