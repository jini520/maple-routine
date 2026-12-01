import { checkSqlite, type SqliteCheck } from '../storage/check-sqlite'

export type { SqliteCheck }

/** 시험 빌드의 첫 화면이 부르는 브라우저 SQLite 재기. 화면은 저장소를 직접 부르지 않고 이 함수를 거친다 */
export function measureBrowserSqlite(): Promise<SqliteCheck> {
  return checkSqlite()
}
