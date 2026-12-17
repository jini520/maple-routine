/**
 * 브라우저 SQLite 를 여는 전용 워커. OPFS 의 동기 접근 핸들은 전용 워커에서만 열려서 SQLite 를 탭이 아니라 여기서 돌린다.
 *
 * VFS 는 `OPFSCoopSyncVFS` 다. 같은 DB 파일을 여러 탭이 함께 열 수 있다. 쓰는 탭이 파일을 잡고 있으면 다른 탭은 놓을 때까지 기다린다.
 */
import * as SQLite from '@journeyapps/wa-sqlite'
import SQLiteESMFactory from '@journeyapps/wa-sqlite/dist/wa-sqlite.mjs'
import { OPFSCoopSyncVFS } from '@journeyapps/wa-sqlite/src/examples/OPFSCoopSyncVFS.js'

import type { SqliteRequest, SqliteResponse, SqliteValue } from './sqlite-protocol'
import { bindableOf } from './sqlite-values'

/** VFS 이름. OPFS 의 폴더 이름이 아니라 SQLite 에 등록하는 이름이다 */
const VFS_NAME = 'maple-routine-opfs'

let api: SQLiteAPI | null = null
let db: number | null = null

async function sqliteApi(): Promise<SQLiteAPI> {
  if (api !== null) return api
  const module = await SQLiteESMFactory()
  const sqlite3 = SQLite.Factory(module)
  sqlite3.vfs_register(await OPFSCoopSyncVFS.create(VFS_NAME, module), true)
  api = sqlite3
  return sqlite3
}

function opened(): number {
  if (db === null) throw new Error('SQLite DB 가 아직 열리지 않았습니다')
  return db
}

/** 문장을 차례로 돌려 결과 줄을 칸 이름의 객체로 모은 것 */
async function rowsOf(sqlite3: SQLiteAPI, sql: string, values: SqliteValue[]): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = []
  for await (const statement of sqlite3.statements(opened(), sql)) {
    if (values.length > 0) sqlite3.bind_collection(statement, values.map(bindableOf))
    const columns = sqlite3.column_names(statement)
    while ((await sqlite3.step(statement)) === SQLite.SQLITE_ROW) {
      const row = sqlite3.row(statement)
      rows.push(Object.fromEntries(columns.map((column, index) => [column, row[index]])))
    }
  }
  return rows
}

async function handle(request: SqliteRequest): Promise<Record<string, unknown>[]> {
  const sqlite3 = await sqliteApi()
  switch (request.type) {
    case 'open':
      db = await sqlite3.open_v2(request.file)
      return []
    case 'execute':
      await sqlite3.exec(opened(), request.sql)
      return []
    case 'query':
      return rowsOf(sqlite3, request.sql, request.values)
    case 'close':
      if (db !== null) await sqlite3.close(db)
      db = null
      return []
  }
}

// 요청은 받은 차례대로 하나씩 돈다. 앞 요청이 끝나기 전에 다음 문장을 돌리면 트랜잭션 안의 쓰기 차례가 섞인다.
let queue: Promise<void> = Promise.resolve()

self.onmessage = (event: MessageEvent<SqliteRequest>) => {
  const request = event.data
  queue = queue.then(async () => {
    let response: SqliteResponse
    try {
      response = { id: request.id, ok: true, rows: await handle(request) }
    } catch (error: unknown) {
      response = { id: request.id, ok: false, message: error instanceof Error ? error.message : String(error) }
    }
    self.postMessage(response)
  })
}
