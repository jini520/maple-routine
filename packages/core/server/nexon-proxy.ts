/**
 * 웹의 넥슨 로그인 사용자를 위해 우리 서버가 서버의 키로 넥슨을 대신 부르는 길(`POST /v1/nexon/request`).
 *
 * 웹 번들에는 개발자 키를 넣지 않는다. 누구나 개발자 도구로 번들을 열어 볼 수 있어서다. 서버는 정해 둔 캐릭터 · 유니온 경로만 부르고
 * 넥슨의 상태와 본문을 그대로 돌려준다. 우리 키가 거절되면 502 다. 판정은 넥슨을 직접 부를 때와 같이 `nexon/http.ts` 가 한다.
 *
 * 경로를 하나씩 보내지 않고 `BATCH_WINDOW_MS` 동안 들어온 경로를 요청 하나로 묶는다. 앱 박스 nginx 가 IP 마다 초당 10건까지 받고
 * 프렌즈 조회 · 공지 · 사용 로그가 같은 몫을 쓰기 때문이다. 서버는 넥슨의 답이 오는 대로 경로마다 `{ i, status, body }` 한 줄을
 * NDJSON 으로 흘리고(`i` 는 보낸 차례), 경로마다 자기 줄이 오면 그 답을 돌려준다. 요청이 통째로 거절되면 묶인 경로마다 그 상태를 준다.
 *
 * GET 이 아니라 POST 인 것은 ocid 를 주소에 싣지 않으려는 것이다. 주소는 nginx 접근 기록에 남는다.
 */
import { getStreamingFetchPort, type StreamingResponse } from '../native/ports'
import { API_BASE_URL } from './base-url'
import { whenAdmitted } from './admission'

/** 경로를 모으는 시간. 첫 경로가 들어온 때부터 잰다. */
export const BATCH_WINDOW_MS = 50

/** 한 요청에 싣는 경로의 상한. 서버가 이보다 많으면 요청 전체를 400 으로 거절한다. */
export const MAX_PATHS_PER_REQUEST = 100

/** 요청 사이의 최소 간격. 1초에 4건이라 프렌즈 조회와 겹쳐도 nginx 의 몰림 몫(20건) 안에 든다. */
export const MIN_REQUEST_GAP_MS = 250

/** 몸체가 없어야 하는 상태. `Response` 는 이 상태에 몸체를 주면 던진다. */
const NULL_BODY_STATUS = new Set([204, 205, 304])

interface Waiter {
  path: string
  signal: AbortSignal
  settled: boolean
  settle(answer: Response | Error): void
}

interface Gathering {
  waiters: Waiter[]
  timer: ReturnType<typeof setTimeout>
}

/** 세션마다 모으는 중인 경로. 세션이 다르면 한 요청에 실을 수 없다. */
const gatheringBySession = new Map<string, Gathering>()

/** 다음 요청을 보내도 되는 가장 이른 시각. 세션이 바뀌어도 같은 기기의 IP 라 하나를 함께 쓴다. */
let nextSendAt = 0

/**
 * 경로 하나를 서버에 대신 부르게 하고 그 답을 넥슨의 답처럼 돌려준다. 시간 제한은 부르는 쪽의 `signal` 이고, 그만두면 그 경로만 빠진다.
 *
 * @example setNexonProxy(requestNexonViaServer)
 */
export function requestNexonViaServer(session: string, path: string, signal: AbortSignal): Promise<Response> {
  return new Promise<Response>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    const waiter: Waiter = {
      path,
      signal,
      settled: false,
      settle(answer) {
        if (waiter.settled) return
        waiter.settled = true
        signal.removeEventListener('abort', quit)
        if (answer instanceof Response) resolve(answer)
        else reject(answer)
      },
    }
    const quit = (): void => {
      leave(session, waiter)
      waiter.settle(signal.reason instanceof Error ? signal.reason : new Error('대리 조회를 그만뒀습니다'))
    }
    signal.addEventListener('abort', quit, { once: true })
    join(session, waiter)
  })
}

/** 테스트가 모으던 경로와 요청 간격을 비운다. */
export function resetNexonProxyForTest(): void {
  for (const gathering of gatheringBySession.values()) clearTimeout(gathering.timer)
  gatheringBySession.clear()
  nextSendAt = 0
}

function join(session: string, waiter: Waiter): void {
  let gathering = gatheringBySession.get(session)
  if (gathering === undefined) {
    const created: Gathering = { waiters: [], timer: setTimeout(() => ripen(session, created), BATCH_WINDOW_MS) }
    gathering = created
    gatheringBySession.set(session, gathering)
  }
  gathering.waiters.push(waiter)
  if (gathering.waiters.length >= MAX_PATHS_PER_REQUEST) close(session, gathering)
}

/** 아직 보내지 않은 묶음에서 그만둔 경로를 뺀다. 묶음이 비면 거둔다. */
function leave(session: string, waiter: Waiter): void {
  const gathering = gatheringBySession.get(session)
  if (gathering === undefined) return
  gathering.waiters = gathering.waiters.filter((other) => other !== waiter)
  if (gathering.waiters.length > 0) return
  clearTimeout(gathering.timer)
  gatheringBySession.delete(session)
}

/** 모으는 시간이 끝났다. 앞 요청과의 간격이 아직이면 그때까지 더 모은다. */
function ripen(session: string, gathering: Gathering): void {
  const wait = nextSendAt - Date.now()
  if (wait > 0) {
    gathering.timer = setTimeout(() => ripen(session, gathering), wait)
    return
  }
  close(session, gathering)
}

/** 묶음을 닫고 다음 간격에 보낸다. 상한을 채운 묶음은 간격이 아직이어도 닫아 둔다. 새 경로는 다음 묶음으로 간다. */
function close(session: string, gathering: Gathering): void {
  clearTimeout(gathering.timer)
  gatheringBySession.delete(session)
  const now = Date.now()
  const at = Math.max(now, nextSendAt)
  nextSendAt = at + MIN_REQUEST_GAP_MS
  if (at > now) setTimeout(() => void send(session, gathering.waiters), at - now)
  else void send(session, gathering.waiters)
}

async function send(session: string, waiters: readonly Waiter[]): Promise<void> {
  await whenAdmitted()
  const live = waiters.filter((waiter) => !waiter.settled)
  if (live.length === 0) return
  const controller = new AbortController()
  // 묶인 경로가 모두 그만두면 요청도 거둔다. 하나라도 남으면 그 경로의 답을 받으려고 그대로 둔다.
  const giveUp = (): void => {
    if (live.every((waiter) => waiter.settled)) controller.abort()
  }
  for (const waiter of live) waiter.signal.addEventListener('abort', giveUp, { once: true })
  try {
    const res = await getStreamingFetchPort().fetch(`${API_BASE_URL}/nexon/request`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session}`, 'content-type': 'application/json' },
      body: JSON.stringify({ paths: live.map((waiter) => waiter.path) }),
      signal: controller.signal,
    })
    if (!res.ok) {
      const body = await readAll(res)
      for (const waiter of live) waiter.settle(answerOf(res.status, body))
      return
    }
    await readLines(res, (text) => {
      const line = parseLine(text)
      if (line === null) return
      live[line.i]?.settle(answerOf(line.status, line.body))
    })
    const cut = new TypeError('대리 조회의 답이 오기 전에 끊겼습니다')
    for (const waiter of live) waiter.settle(cut)
  } catch (error) {
    const failure = error instanceof Error ? error : new TypeError('대리 조회에 실패했습니다')
    for (const waiter of live) waiter.settle(failure)
  } finally {
    for (const waiter of live) waiter.signal.removeEventListener('abort', giveUp)
  }
}

/** 서버의 답 하나를 넥슨의 답처럼 만든다. 상태가 `Response` 로 만들 수 없는 값이면 못 닿은 것으로 본다. */
function answerOf(status: number, body: string): Response | Error {
  if (!Number.isInteger(status) || status < 200 || status > 599) {
    return new TypeError(`대리 조회가 알 수 없는 상태를 줬습니다 (status: ${status})`)
  }
  const empty = body.length === 0 || NULL_BODY_STATUS.has(status)
  return new Response(empty ? null : body, { status, headers: { 'content-type': 'application/json' } })
}

function parseLine(text: string): { i: number; status: number; body: string } | null {
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== 'object' || value === null) return null
    const { i, status, body } = value as { i?: unknown; status?: unknown; body?: unknown }
    if (typeof i !== 'number' || typeof status !== 'number' || typeof body !== 'string') return null
    return { i, status, body }
  } catch {
    return null
  }
}

/** 몸체를 줄로 나눠 하나씩 넘긴다. 청크 경계에서 갈라진 줄은 잇고, 하트비트 빈 줄은 버린다. */
async function readLines(res: StreamingResponse, onLine: (text: string) => void): Promise<void> {
  let carry = ''
  const take = (text: string): void => {
    const parts = text.split('\n')
    carry = parts.pop() ?? ''
    for (const part of parts) if (part.length > 0) onLine(part)
  }
  const decoder = new TextDecoder()
  const reader = res.body?.getReader()
  if (reader === undefined) return
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    take(carry + decoder.decode(value, { stream: true }))
  }
  take(`${carry}${decoder.decode()}\n`)
}

/** 거절된 요청의 몸체 전부. 경로마다 같은 몸체를 받아, 넥슨의 답을 읽을 때처럼 에러 코드를 찾는다. */
async function readAll(res: StreamingResponse): Promise<string> {
  const reader = res.body?.getReader()
  if (reader === undefined) return ''
  const decoder = new TextDecoder()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  return text + decoder.decode()
}
