// 웹의 로그인 사용자는 서버가 서버의 키로 넥슨을 대신 부른다. 경로 하나씩 보내면 앱 박스 nginx 의 IP 당 속도 제한에 걸려,
// 같은 순간의 경로를 요청 하나로 묶고 서버가 흘리는 줄을 경로마다 나눠 돌려준다.
import { setStreamingFetchPort, type StreamingFetchPort, type StreamingResponse } from '../../native/ports'
import {
  BATCH_WINDOW_MS,
  MAX_PATHS_PER_REQUEST,
  MIN_REQUEST_GAP_MS,
  requestNexonViaServer,
  resetNexonProxyForTest,
} from '../nexon-proxy'

const OCID = 'a1b2c3d4e5f60718293a4b5c6d7e8f90'
const BASIC = `/maplestory/v1/character/basic?ocid=${OCID}&date=2026-11-30`
const UNION = `/maplestory/v1/user/union-raider?ocid=${OCID}`

const serverFetch = jest.fn<Promise<StreamingResponse>, Parameters<StreamingFetchPort['fetch']>>()

/** 청크를 손으로 흘리는 응답. `push` 한 만큼만 읽히고 `close` 하면 끝난다. */
function 흘리는응답(status = 200) {
  const encoder = new TextEncoder()
  const chunks: (Uint8Array | null)[] = []
  let wake: (() => void) | null = null
  const response: StreamingResponse = {
    ok: status >= 200 && status < 300,
    status,
    body: {
      getReader: () => ({
        read: async () => {
          while (chunks.length === 0) await new Promise<void>((resolve) => (wake = resolve))
          const value = chunks.shift()
          return value === null || value === undefined ? { done: true } : { done: false, value }
        },
      }),
    },
  }
  const feed = (chunk: Uint8Array | null) => {
    chunks.push(chunk)
    wake?.()
    wake = null
  }
  return {
    response,
    push: (text: string) => feed(encoder.encode(text)),
    close: () => feed(null),
  }
}

const 줄 = (i: number, status: number, body: string) => `${JSON.stringify({ i, status, body })}\n`
const 보낸경로 = (call: number) => (JSON.parse(serverFetch.mock.calls[call]?.[1].body ?? '{}') as { paths: string[] }).paths
const 부르기 = (path: string, signal = new AbortController().signal) => requestNexonViaServer('세션', path, signal)

beforeEach(() => {
  jest.useFakeTimers()
  serverFetch.mockReset()
  resetNexonProxyForTest()
  setStreamingFetchPort({ fetch: serverFetch })
})
afterEach(() => {
  jest.useRealTimers()
})

it('세션을 Bearer 로, 부를 경로 목록을 몸체로 보내고 ocid 를 주소에 싣지 않는다', async () => {
  const stream = 흘리는응답()
  serverFetch.mockResolvedValue(stream.response)

  const answer = 부르기(BASIC)
  await jest.advanceTimersByTimeAsync(BATCH_WINDOW_MS)
  stream.push(줄(0, 200, '{"character_name":"아델"}'))
  stream.close()

  const response = await answer
  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({ character_name: '아델' })
  const [url, init] = serverFetch.mock.calls[0] ?? []
  expect(url).toBe('https://api.mapleroutine.store/v1/nexon/request')
  expect(url).not.toContain(OCID)
  expect(init).toMatchObject({ method: 'POST' })
  expect(init?.headers.Authorization).toBe('Bearer 세션')
  expect(보낸경로(0)).toEqual([BASIC])
})

it('같은 순간 들어온 경로를 요청 하나로 묶고, 상한을 넘는 경로는 다음 요청으로 넘긴다', async () => {
  serverFetch.mockImplementation(async () => 흘리는응답().response)

  for (let n = 0; n <= MAX_PATHS_PER_REQUEST; n += 1) void 부르기(n % 2 === 0 ? BASIC : UNION)
  await jest.advanceTimersByTimeAsync(0)

  // 상한을 채운 묶음은 모으는 시간을 기다리지 않는다.
  expect(serverFetch).toHaveBeenCalledTimes(1)
  expect(보낸경로(0)).toHaveLength(MAX_PATHS_PER_REQUEST)

  await jest.advanceTimersByTimeAsync(MIN_REQUEST_GAP_MS)
  expect(serverFetch).toHaveBeenCalledTimes(2)
  expect(보낸경로(1)).toEqual([BASIC])
})

// 느린 답 하나가 나머지를 붙잡지 않게, 요청이 끝나기 전에도 자기 줄이 온 경로는 돌려받는다.
it('경로마다 자기 줄을 받는 대로 돌려받는다', async () => {
  const stream = 흘리는응답()
  serverFetch.mockResolvedValue(stream.response)
  const basic = 부르기(BASIC)
  const union = 부르기(UNION)
  let unionDone = false
  void union.then(() => (unionDone = true))
  await jest.advanceTimersByTimeAsync(BATCH_WINDOW_MS)

  // 줄이 청크 경계에서 갈라져 와도 잇는다. 빈 줄은 하트비트라 버린다.
  const line = 줄(1, 429, '{"error":{"name":"OPENAPI00007"}}')
  stream.push(`\n${line.slice(0, 10)}`)
  stream.push(line.slice(10))
  await jest.advanceTimersByTimeAsync(0)

  expect(unionDone).toBe(true)
  expect((await union).status).toBe(429)
  stream.push(줄(0, 200, '{}'))
  stream.close()
  expect((await basic).status).toBe(200)
})

// nginx 가 IP 마다 초당 10건(몰림 20건)까지 받고, 프렌즈 조회 · 공지 · 사용 로그가 같은 몫을 쓴다.
it('요청 사이를 250ms 아래로 줄이지 않고, 그동안 들어온 경로는 다음 요청에 모은다', async () => {
  serverFetch.mockImplementation(async () => 흘리는응답().response)

  void 부르기(BASIC)
  await jest.advanceTimersByTimeAsync(BATCH_WINDOW_MS)
  expect(serverFetch).toHaveBeenCalledTimes(1)

  void 부르기(UNION)
  await jest.advanceTimersByTimeAsync(BATCH_WINDOW_MS)
  void 부르기(BASIC)
  await jest.advanceTimersByTimeAsync(MIN_REQUEST_GAP_MS - BATCH_WINDOW_MS - 1)
  expect(serverFetch).toHaveBeenCalledTimes(1)

  await jest.advanceTimersByTimeAsync(1)
  expect(serverFetch).toHaveBeenCalledTimes(2)
  expect(보낸경로(1)).toEqual([UNION, BASIC])
})

// 요청이 통째로 거절되면 묶인 경로마다 그 상태를 받은 것으로 읽어야, 판정이 한 건씩 부를 때와 같다.
it('요청이 거절되면 묶인 경로마다 그 상태를 돌려받는다', async () => {
  for (const status of [401, 503]) {
    const stream = 흘리는응답(status)
    serverFetch.mockResolvedValueOnce(stream.response)
    const answers = [부르기(BASIC), 부르기(UNION)]
    stream.push('<html>503 Service Temporarily Unavailable</html>')
    stream.close()
    await jest.advanceTimersByTimeAsync(MIN_REQUEST_GAP_MS)

    const responses = await Promise.all(answers)
    expect(responses.map((response) => response.status)).toEqual([status, status])
  }
})

it('줄이 오기 전에 끊기거나 닿지 못하면 남은 경로는 실패로 돌려받는다', async () => {
  const stream = 흘리는응답()
  serverFetch.mockResolvedValueOnce(stream.response)
  const basic = 부르기(BASIC)
  const union = 부르기(UNION).catch((error: unknown) => error)
  await jest.advanceTimersByTimeAsync(BATCH_WINDOW_MS)
  stream.push(줄(0, 200, '{}'))
  stream.close()

  expect((await basic).status).toBe(200)
  expect(await union).toBeInstanceOf(Error)

  serverFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  const offline = 부르기(BASIC).catch((error: unknown) => error)
  await jest.advanceTimersByTimeAsync(MIN_REQUEST_GAP_MS)
  expect(await offline).toBeInstanceOf(TypeError)
})

// 부르는 쪽의 시간 제한이 끝난 경로만 빠져야 한다. 같은 묶음의 다른 경로까지 거두면 멀쩡한 조회가 실패한다.
it('기다리다 그만둔 경로만 빠지고 나머지는 그대로 보낸다', async () => {
  const stream = 흘리는응답()
  serverFetch.mockResolvedValue(stream.response)
  const quit = new AbortController()
  const basic = 부르기(BASIC, quit.signal).catch((error: unknown) => error)
  const union = 부르기(UNION)

  quit.abort()
  await jest.advanceTimersByTimeAsync(BATCH_WINDOW_MS)
  stream.push(줄(0, 200, '{}'))
  stream.close()

  expect(await basic).toBeInstanceOf(Error)
  expect(보낸경로(0)).toEqual([UNION])
  expect((await union).status).toBe(200)
  expect(serverFetch.mock.calls[0]?.[1].signal.aborted).toBe(false)
})
