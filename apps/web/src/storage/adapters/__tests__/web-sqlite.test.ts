import { createWebSqlitePort, type SqliteWorkerLike } from '../web-sqlite'
import type { SqliteRequest, SqliteResponse } from '../sqlite-protocol'

/** 요청을 받아 두고 테스트가 원하는 차례로 답하는 가짜 워커 */
function fakeWorker() {
  const requests: SqliteRequest[] = []
  const listeners: { message: ((event: MessageEvent<SqliteResponse>) => void)[]; error: ((event: ErrorEvent) => void)[] } = {
    message: [],
    error: [],
  }
  let terminated = false
  const worker: SqliteWorkerLike = {
    postMessage: (message) => requests.push(message),
    addEventListener: (type: 'message' | 'error', listener: never) => listeners[type].push(listener),
    terminate: () => {
      terminated = true
    },
  }
  return {
    worker,
    requests,
    reply: (response: SqliteResponse) => listeners.message.forEach((listener) => listener({ data: response } as MessageEvent<SqliteResponse>)),
    crash: (message: string) => listeners.error.forEach((listener) => listener({ message } as ErrorEvent)),
    isTerminated: () => terminated,
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

async function openedConnection() {
  const fake = fakeWorker()
  const port = createWebSqlitePort({ spawn: () => fake.worker, storageRoot: jest.fn() })
  const connection = await port.createConnection('boss_profit', 'no-encryption', 1)
  const opening = connection.open()
  fake.reply({ id: fake.requests[0].id, ok: true, rows: [] })
  await opening
  return { fake, port, connection }
}

describe('웹 SQLite 포트', () => {
  it('조회 결과를 core 가 읽는 `values` 로 돌려준다', async () => {
    // core 의 `ensureColumn` · 저장소가 `result.values` 를 읽는다. 이름이 어긋나면 조회가 조용히 빈 결과가 된다.
    const { fake, connection } = await openedConnection()

    const querying = connection.query('PRAGMA table_info(boss_drops)', ['x'])
    await flush()
    fake.reply({ id: fake.requests[1].id, ok: true, rows: [{ name: 'id' }] })

    expect(fake.requests[1]).toMatchObject({ type: 'query', sql: 'PRAGMA table_info(boss_drops)', values: ['x'] })
    await expect(querying).resolves.toEqual({ values: [{ name: 'id' }] })
  })

  it('응답이 요청 차례와 다르게 와도 번호로 짝을 맞춘다', async () => {
    const { fake, connection } = await openedConnection()

    const first = connection.query('SELECT 1')
    const second = connection.query('SELECT 2')
    await flush()
    fake.reply({ id: fake.requests[2].id, ok: true, rows: [{ n: 2 }] })
    fake.reply({ id: fake.requests[1].id, ok: true, rows: [{ n: 1 }] })

    await expect(first).resolves.toEqual({ values: [{ n: 1 }] })
    await expect(second).resolves.toEqual({ values: [{ n: 2 }] })
  })

  it('SQLite 오류는 그 요청의 실패로 올린다', async () => {
    const { fake, connection } = await openedConnection()

    const running = connection.run('INSERT INTO boss_drops DEFAULT VALUES')
    await flush()
    fake.reply({ id: fake.requests[1].id, ok: false, message: 'NOT NULL constraint failed: boss_drops.id' })

    await expect(running).rejects.toThrow('NOT NULL constraint failed')
  })

  it('워커가 죽으면 기다리던 요청을 모두 실패로 돌린다', async () => {
    // 응답 없이 매달리면 core 가 열기 시간 제한(10초)까지 기다린 뒤에야 다시 연다.
    const { fake, connection } = await openedConnection()

    const waiting = [connection.query('SELECT 1'), connection.execute('PRAGMA foreign_keys = ON')]
    await flush()
    fake.crash('wasm 을 받지 못했습니다')

    for (const request of waiting) await expect(request).rejects.toThrow('wasm 을 받지 못했습니다')
    // 죽은 워커에 보낸 요청도 매달리지 않는다. core 가 커넥션을 닫을 때 `close` 를 보낸다.
    await expect(connection.query('SELECT 1')).rejects.toThrow('wasm 을 받지 못했습니다')
  })

  it('커넥션을 닫으면 DB 를 닫고 워커를 끝낸다', async () => {
    const { fake, port } = await openedConnection()
    expect(await port.isConnection('boss_profit')).toBe(true)

    const closing = port.closeConnection('boss_profit')
    await flush()
    fake.reply({ id: fake.requests[1].id, ok: true, rows: [] })
    await closing

    expect(fake.requests[1].type).toBe('close')
    expect(fake.isTerminated()).toBe(true)
    expect(await port.isConnection('boss_profit')).toBe(false)
  })

  it('없는 파일을 지우라고 하면 아무것도 하지 않는다', async () => {
    const missing = Object.assign(new Error('없음'), { name: 'NotFoundError' })
    const root = { removeEntry: jest.fn().mockRejectedValue(missing), getDirectoryHandle: jest.fn() }
    const port = createWebSqlitePort({ spawn: () => fakeWorker().worker, storageRoot: async () => root as never })

    await expect(port.removeFile('/boss_profit-before-1.0.15.db')).resolves.toBeUndefined()
    expect(root.removeEntry).toHaveBeenCalledWith('boss_profit-before-1.0.15.db')
  })
})
