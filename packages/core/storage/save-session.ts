/**
 * 손으로 적는 저장 한 번이 쓰는 곳. 저장은 서버가 받은 뒤에 확정하므로, 저장소 함수가 쓴 것을 그때까지 되돌릴 수 있어야 한다.
 *
 * 저장소 함수는 이것을 받으면 자기 트랜잭션을 열지 않고 저장이 연 트랜잭션 안에서 쓴다. Preferences 기록은 쓰지 않고 모아 둔다.
 * Preferences 는 SQLite 밖이라 트랜잭션으로 되돌릴 수 없다.
 *
 * @see docs/foundation/server-sync.md `손으로 적는 저장`
 */
import { preferences, type PreferencesPort, type SqliteDbConnection } from './ports'
import type { ServerSyncTable } from './server-sync-queue'
import { getBossProfitDb } from './sqlite/db'
import { inTransaction } from './sqlite/transaction'

export interface SaveSession {
  /** 저장이 연 트랜잭션 안의 연결. 기록 표에 쓰지 않는 저장이면 `null` */
  readonly db: SqliteDbConnection | null
  /** 쓰기는 모아 두고 읽기는 모아 둔 값을 먼저 읽는 Preferences */
  readonly prefs: PreferencesPort
  /** 이 저장이 바꾼 Preferences 기록의 대기 줄 id 를 적어 두는 일. 저장이 그 기록을 서버에 보낸다 */
  notePreferenceRecords(table: ServerSyncTable, recordIds: readonly string[]): void
}

/** 저장 안이면 모아 두는 Preferences, 아니면 기기의 Preferences. */
export function prefsOf(session: SaveSession | undefined): PreferencesPort {
  return session?.prefs ?? preferences
}

/**
 * 기록 표에 쓰는 일. 저장 안이면 그 저장이 연 트랜잭션 안에서, 아니면 트랜잭션 하나를 열어 돈다.
 *
 * 저장 안에서 `inTransaction` 을 부르면 저장의 트랜잭션이 끝나기를 기다리며 멈춘다. 저장이 부르는 저장소 함수는 모두 이 함수로 쓴다.
 *
 * @example await inRecordTransaction(session, (db) => db.run('DELETE FROM inventory_items WHERE id = ?', [id]))
 */
export async function inRecordTransaction<T>(
  session: SaveSession | undefined,
  work: (db: SqliteDbConnection) => Promise<T>,
): Promise<T> {
  if (session !== undefined) {
    if (session.db === null) throw new Error('기록 표를 받지 않는 저장 경로가 기록 표에 썼다')
    return work(session.db)
  }
  const db = await getBossProfitDb()
  return inTransaction(db, () => work(db))
}

/** Preferences 기록 쓰기를 잇는 줄. */
let preferenceRecordWrites: Promise<unknown> = Promise.resolve()

/**
 * Preferences 기록을 읽고 고쳐 쓰는 일을 차례로 돌리는 함수. 손으로 적는 저장과 받기가 여기에 선다.
 *
 * 목록은 키 하나에 통째로 든다. 저장이 서버 답을 기다리는 사이에 받기가 같은 키를 고치면, 저장이 기다리기 전에 읽은 목록으로 덮어
 * 받은 항목이 사라진다. `work` 안에서 다시 부르면 자기 차례를 기다리며 멈춘다.
 *
 * @example await writePreferenceRecords(() => applyPulledPreferenceRecords(records, lookup))
 */
export function writePreferenceRecords<T>(work: () => Promise<T>): Promise<T> {
  const run = preferenceRecordWrites.then(work)
  preferenceRecordWrites = run.catch(() => undefined)
  return run
}

/** 쓰기를 모아 둔 Preferences. */
export interface StagedPreferences {
  port: PreferencesPort
  /** 모아 둔 값을 기기의 Preferences 에 쓰는 일. 모은 차례대로 */
  write(): Promise<void>
}

/**
 * 쓰기를 모아 두는 Preferences. 읽기는 모아 둔 값이 있으면 그 값이다. 한 저장의 뒤 단계가 앞 단계가 바꾼 값을 읽는다.
 *
 * @param base 모아 둔 값이 없는 키를 읽고, `write` 가 쓰는 곳
 */
export function stagePreferences(base: PreferencesPort): StagedPreferences {
  /** 지운 키는 `null` */
  const staged = new Map<string, string | null>()
  return {
    port: {
      get: async (key) => (staged.has(key) ? (staged.get(key) ?? null) : base.get(key)),
      set: async (key, value) => {
        staged.set(key, value)
      },
      remove: async (key) => {
        staged.set(key, null)
      },
      keys: async () => {
        const keys = new Set(await base.keys())
        for (const [key, value] of staged) {
          if (value === null) keys.delete(key)
          else keys.add(key)
        }
        return [...keys]
      },
    },
    write: async () => {
      for (const [key, value] of staged) {
        if (value === null) await base.remove(key)
        else await base.set(key, value)
      }
    },
  }
}
