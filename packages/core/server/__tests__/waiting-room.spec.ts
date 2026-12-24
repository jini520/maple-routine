// 서버가 바쁜지 묻는 어댑터. 서버가 차례를 세우면 번호와 앞 기기 수를 받는다.
//
// 여기가 지키는 것은 **계약을 다 지킨 답만 들임 · 기다림으로 읽는 것**이다. 칸이 빠진 답을 기다림으로 읽으면 대기실이 빈 값으로
// 서고, 건너뛰기가 없는 화면이라 사용자가 갇힌다.
import { fetchWaitingRoom } from '../waiting-room'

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

const WAIT = { open: false, ticket: 'abc', ahead: 12, etaSeconds: 20, pollSeconds: 3 }

beforeEach(() => {
  jest.restoreAllMocks()
})

it('들이면 들임, 번호 · 앞 기기 수 · 남은 초 · 묻는 초를 다 주면 기다림이다', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(answer(200, { open: true })).mockResolvedValueOnce(answer(200, WAIT))

  await expect(fetchWaitingRoom(null)).resolves.toEqual({ state: 'open' })
  await expect(fetchWaitingRoom('abc')).resolves.toEqual({
    state: 'wait',
    ticket: 'abc',
    ahead: 12,
    etaSeconds: 20,
    pollSeconds: 3,
  })
})

it.each([
  ['번호가 없는 기다림', { ...WAIT, ticket: undefined }],
  ['앞 기기 수가 수가 아닌 기다림', { ...WAIT, ahead: '12' }],
  ['묻는 초가 0 인 기다림', { ...WAIT, pollSeconds: 0 }],
  ['open 이 없는 본문', { ahead: 1 }],
])('%s 는 모름이다', async (_, body) => {
  jest.spyOn(global, 'fetch').mockResolvedValue(answer(200, body))

  await expect(fetchWaitingRoom(null)).resolves.toEqual({ state: 'unknown' })
})

// 404 는 대기실을 모르는 서버의 답이고, 503 은 점검이나 nginx 의 속도 제한이다. 공용 와이파이의 로그인 페이지는 JSON 이 아닌 200 을 준다.
it.each([404, 503, 500])('%p 와 JSON 이 아닌 200 과 응답 없음은 모름이다', async (status) => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(answer(status, { open: true })).mockResolvedValueOnce(answer(200)).mockRejectedValueOnce(new TypeError('끊김'))

  const answers = [await fetchWaitingRoom(null), await fetchWaitingRoom(null), await fetchWaitingRoom(null)]

  expect(answers).toEqual([{ state: 'unknown' }, { state: 'unknown' }, { state: 'unknown' }])
})

// 웹은 api 주소를 다른 출처로 부른다. 머리를 실으면 브라우저가 사전 요청을 먼저 보내, 몇 초마다 묻는 요청이 몰린 때 두 배가 된다.
it('머리를 싣지 않고 번호를 주소에 싣는다', async () => {
  const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(answer(200, { open: true }))

  await fetchWaitingRoom(null)
  await fetchWaitingRoom('a+b/c')

  expect(fetchSpy.mock.calls.map(([url, init]) => [String(url).replace(/^.*\/v1/, ''), init?.headers, init?.method])).toEqual([
    ['/waiting-room', undefined, undefined],
    ['/waiting-room?ticket=a%2Bb%2Fc', undefined, undefined],
  ])
})
