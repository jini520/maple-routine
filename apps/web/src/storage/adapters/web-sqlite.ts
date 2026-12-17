import type { SqliteDbConnection, SqlitePort } from '@maple-routine/core/storage/ports'

import type { SqliteRequest, SqliteResponse, SqliteValue } from './sqlite-protocol'

/** 포트가 쓰는 워커의 부분. 테스트는 같은 모양의 가짜를 넣는다 */
export interface SqliteWorkerLike {
  postMessage(message: SqliteRequest): void
  addEventListener(type: 'message', listener: (event: MessageEvent<SqliteResponse>) => void): void
  addEventListener(type: 'error', listener: (event: ErrorEvent) => void): void
  terminate(): void
}

/** `id` 를 뺀 요청. 보내는 쪽이 번호를 붙인다 */
type Request = SqliteRequest extends infer Each ? (Each extends SqliteRequest ? Omit<Each, 'id'> : never) : never

interface WorkerClient {
  send(request: Request): Promise<Record<string, unknown>[]>
  terminate(): void
}

function workerClient(worker: SqliteWorkerLike): WorkerClient {
  let nextId = 1
  const pending = new Map<number, { resolve: (rows: Record<string, unknown>[]) => void; reject: (error: Error) => void }>()
  /** 워커가 죽은 까닭. 죽은 워커에 보낸 요청은 답이 오지 않으므로 곧바로 실패로 돌린다 */
  let failure: Error | null = null

  worker.addEventListener('message', (event) => {
    const response = event.data
    const waiting = pending.get(response.id)
    if (waiting === undefined) return
    pending.delete(response.id)
    if (response.ok) waiting.resolve(response.rows)
    else waiting.reject(new Error(response.message))
  })
  // 워커가 죽으면 응답이 오지 않는다. 기다리는 요청을 모두 실패로 돌려야 core 의 열기 시간 제한보다 먼저 다시 열 수 있다.
  worker.addEventListener('error', (event) => {
    failure = new Error(event.message || 'SQLite 워커가 멈췄습니다')
    for (const waiting of pending.values()) waiting.reject(failure)
    pending.clear()
  })

  return {
    send(request) {
      if (failure !== null) return Promise.reject(failure)
      const id = nextId++
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        worker.postMessage({ ...request, id } as SqliteRequest)
      })
    },
    terminate() {
      worker.terminate()
    },
  }
}

// 포트의 `values?: unknown[]` 로 실제로 들어오는 것은 core 의 저장소가 넘기는 문자열 · 숫자 · `null` 뿐이다.
const params = (values?: unknown[]): SqliteValue[] => (values ?? []) as SqliteValue[]

/** OPFS 에 두는 DB 파일 이름 */
export const fileOf = (database: string): string => `${database}.db`

export interface WebSqliteOptions {
  /** 커넥션마다 새 SQLite 워커를 띄우는 함수 */
  spawn: () => SqliteWorkerLike
  /** 파일을 지울 때 여는 OPFS 루트 */
  storageRoot: () => Promise<FileSystemDirectoryHandle>
}

/**
 * `SqlitePort` 의 웹 구현. 커넥션마다 워커 하나를 띄우고 문장을 메시지로 보낸다.
 *
 * 스키마 생성 · 칸 보강 · 이관 · 기기 변환 · 트리거는 앱과 같이 core `storage/sqlite/db.ts` 가 맡는다. 이 파일은 워커와 주고받는 일만 한다.
 */
export function createWebSqlitePort({ spawn, storageRoot }: WebSqliteOptions): SqlitePort {
  const openClients = new Map<string, WorkerClient>()

  return {
    async isConnection(database) {
      return openClients.has(database)
    },
    async closeConnection(database) {
      const client = openClients.get(database)
      if (client === undefined) return
      openClients.delete(database)
      try {
        await client.send({ type: 'close' })
      } finally {
        client.terminate()
      }
    },
    async createConnection(database): Promise<SqliteDbConnection> {
      const client = workerClient(spawn())
      return {
        async open() {
          await client.send({ type: 'open', file: fileOf(database) })
          openClients.set(database, client)
        },
        async execute(statement) {
          await client.send({ type: 'execute', sql: statement })
          return {}
        },
        async query(statement, values) {
          return { values: await client.send({ type: 'query', sql: statement, values: params(values) }) }
        },
        async run(statement, values) {
          await client.send({ type: 'query', sql: statement, values: params(values) })
          return {}
        },
      }
    },
    // 워커의 VFS 가 OPFS 루트에 파일 이름 그대로 두어서, `PRAGMA database_list` 의 경로를 루트 기준으로 찾는다.
    async removeFile(path) {
      const parts = path.split('/').filter((part) => part !== '')
      const name = parts.pop()
      if (name === undefined) return
      try {
        let directory = await storageRoot()
        for (const part of parts) directory = await directory.getDirectoryHandle(part)
        await directory.removeEntry(name)
      } catch (error: unknown) {
        if (error instanceof Error && error.name === 'NotFoundError') return
        throw error
      }
    },
  }
}

/** 브라우저에서 쓰는 포트. 처음 커넥션을 만들 때 워커를 띄운다 */
export function browserSqlitePort(): SqlitePort {
  return createWebSqlitePort({
    spawn: () => new Worker(new URL('./sqlite-worker.ts', import.meta.url), { type: 'module' }),
    storageRoot: () => navigator.storage.getDirectory(),
  })
}
