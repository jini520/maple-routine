import { getBossProfitDbUngated } from '@maple-routine/core/storage/sqlite/db'
import { inTransaction } from '@maple-routine/core/storage/sqlite/transaction'

/** 시험 빌드가 브라우저 SQLite 에서 잰 값 */
export interface SqliteCheck {
  /** core 가 DB 를 열고 표 · 이관 · 기기 변환 · 트리거를 마칠 때까지 걸린 밀리초 */
  openMs: number
  tables: number
  triggers: number
  /** 기록 한 줄을 쓰자 대기 표에 들어간 줄 수. 트리거가 돌면 1 이다 */
  queuedByWrite: number
}

/** 시험 쓰기를 되돌리려고 트랜잭션 안에서 던지는 것 */
class RollbackCheckWrite extends Error {}

const countOf = async (sql: string): Promise<number> => {
  const db = await getBossProfitDbUngated()
  return Number((await db.query(sql)).values?.[0]?.n ?? 0)
}

/**
 * core 로 DB 를 열고, 기록 한 줄을 써서 대기 표 트리거가 도는지 보는 일. 쓴 줄은 되돌려서 남기지 않는다.
 *
 * 남기면 그 브라우저가 나중에 로그인했을 때 시험 줄이 서버로 올라간다. 되돌리기는 core 의 `inTransaction` 안에서 던져서 한다. 같은
 * 연결의 다른 트랜잭션과 차례가 섞이지 않게 하려는 것이다.
 */
export async function checkSqlite(): Promise<SqliteCheck> {
  const started = performance.now()
  const db = await getBossProfitDbUngated()
  const openMs = Math.round(performance.now() - started)

  let queuedByWrite = 0
  try {
    await inTransaction(db, async () => {
      const before = await countOf('SELECT count(*) AS n FROM server_sync_queue')
      await db.run(
        `INSERT INTO boss_split_settings (id, ocid, boss_difficulty_id, split_type, split_fee_follows_mvp_grade, created_at, updated_at)
         VALUES ('web-check', 'web-check', 'web-check', 'excluded', 1, '', '')`,
      )
      queuedByWrite = (await countOf('SELECT count(*) AS n FROM server_sync_queue')) - before
      throw new RollbackCheckWrite()
    })
  } catch (error: unknown) {
    if (!(error instanceof RollbackCheckWrite)) throw error
  }

  return {
    openMs,
    tables: await countOf("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'"),
    triggers: await countOf("SELECT count(*) AS n FROM sqlite_master WHERE type = 'trigger'"),
    queuedByWrite,
  }
}
