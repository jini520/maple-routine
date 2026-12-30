// 휴대폰의 처음 동기화를 기다리는지 묻는 어댑터. 웹이 캐릭터 설정 대신 안내 창을 세울지 정한다.
//
// 여기가 지키는 것은 **모르는 답을 기다림으로도 기다리지 않음으로도 읽지 않는 것**이다. 못 받으면 던지고, 부르는 쪽이 캐릭터
// 설정으로 넘어간다.
import { API_BASE_URL } from '../base-url'
import { fetchFirstSyncWaiting, FIRST_SYNC_TIMEOUT_MS } from '../first-sync'

/** 본문을 안 주면 JSON 이 아닌 응답이다. */
function answer(status: number, body?: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body === undefined) throw new SyntaxError('JSON 이 아니다')
      return body
    },
  } as Response
}

const HEADERS = { 'x-maple-id-hash': 'a'.repeat(64) }

beforeEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

it.each([true, false])('신원 헤더로 묻고 waiting 이 %p 면 그대로 준다', async (waiting) => {
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(answer(200, { waiting }))

  await expect(fetchFirstSyncWaiting(HEADERS)).resolves.toBe(waiting)
  expect(fetch).toHaveBeenCalledWith(`${API_BASE_URL}/me/first-sync`, expect.objectContaining({ headers: HEADERS }))
})

// 401 은 세션이 끝난 것이고, 공용 와이파이의 로그인 페이지는 어느 주소에나 200 을 준다.
it.each([
  ['401', answer(401, { message: 'unauthorized' })],
  ['503', answer(503)],
  ['JSON 이 아닌 200', answer(200)],
  ['표시가 참 거짓이 아닌 200', answer(200, { waiting: 'true' })],
  ['표시가 없는 200', answer(200, {})],
])('%s 은 던진다', async (_name, response) => {
  jest.spyOn(global, 'fetch').mockResolvedValue(response)

  await expect(fetchFirstSyncWaiting(HEADERS)).rejects.toThrow()
})

it('응답이 없으면 던진다', async () => {
  jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

  await expect(fetchFirstSyncWaiting(HEADERS)).rejects.toThrow()
})

// 묻는 동안은 창을 세우지 않는다. 오래 기다리면 빈 페이지가 그만큼 남는다.
it('정한 시간 안에 답이 없으면 요청을 끊고 던진다', async () => {
  jest.useFakeTimers()
  jest.spyOn(global, 'fetch').mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      }),
  )

  const asked = fetchFirstSyncWaiting(HEADERS)
  const settled = expect(asked).rejects.toThrow()
  // 시간 제한 타이머는 서버가 들이기를 기다린 뒤에 켜진다.
  await jest.advanceTimersByTimeAsync(FIRST_SYNC_TIMEOUT_MS)

  await settled
})
