// 로그인 세션으로 보낸 요청을 서버가 401 로 거절한 것을 알리는 일. 부르는 곳마다 401 을 따로 보면 빠뜨린 요청에서 로그인 만료를 알 수 없다.
import { fetchAccountDeletion } from '../account-deletion'
import { fetchFirstSyncWaiting } from '../first-sync'
import { revokeNexonSession } from '../nexon-auth'
import { setSessionRejectedReporter } from '../session-rejected'
import { jsonCall, writeCall } from '../write'

const fetchMock = jest.fn()
const reporter = jest.fn()

function answer(status: number) {
  return { ok: status < 400, status, headers: new Headers(), json: async () => ({}) }
}

beforeEach(() => {
  fetchMock.mockReset()
  reporter.mockReset()
  global.fetch = fetchMock as unknown as typeof fetch
  setSessionRejectedReporter(reporter)
})

afterEach(() => setSessionRejectedReporter(null))

it.each([
  ['jsonCall', jsonCall],
  ['writeCall', writeCall],
])('%s 가 세션을 싣고 401 을 받으면 실은 세션을 알린다', async (_name, call) => {
  fetchMock.mockResolvedValue(answer(401))

  await call('/sync/pull', { method: 'POST', headers: { Authorization: 'Bearer s1', 'content-type': 'application/json' } })

  expect(reporter).toHaveBeenCalledExactlyOnceWith('s1')
})

// 켤 때마다 나가는 요청이다. 동기화를 바로 하지 않는 웹 페이지는 이것으로만 만료를 안다.
it.each([
  ['삭제 예약', fetchAccountDeletion],
  ['처음 동기화 기다림', fetchFirstSyncWaiting],
])('%s을 묻다가 401 을 받아도 실은 세션을 알린다', async (_name, ask) => {
  fetchMock.mockResolvedValue(answer(401))

  await expect(ask({ Authorization: 'Bearer s1' })).rejects.toThrow()

  expect(reporter).toHaveBeenCalledExactlyOnceWith('s1')
})

it('다른 거절과 성공, 연결 실패는 알리지 않는다', async () => {
  const init = { method: 'POST', headers: { Authorization: 'Bearer s1' } }
  for (const status of [200, 400, 403, 409, 500, 503]) {
    fetchMock.mockResolvedValueOnce(answer(status))
    await jsonCall('/sync/pull', init)
  }
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  await jsonCall('/sync/pull', init)

  expect(reporter).not.toHaveBeenCalled()
})

// 로그인 없이 키만 쓰는 사용자에게는 만료될 로그인이 없다.
it('세션 없이 보낸 요청의 401 은 알리지 않는다', async () => {
  fetchMock.mockResolvedValue(answer(401))

  await jsonCall('/sync/pull', { method: 'POST', headers: { 'x-maple-id-hash': 'h' } })
  await jsonCall('/sync/changed', { method: 'POST' })

  expect(reporter).not.toHaveBeenCalled()
})

// 로그아웃은 서버에서 세션을 거둔 뒤에 기기에서 지운다. 그 사이에 도는 동기화의 401 로 로그아웃하는 사람에게 만료 모달이 뜨면 안 된다.
it('앱이 스스로 거둔 세션의 401 은 알리지 않는다', async () => {
  fetchMock.mockResolvedValue(answer(204))
  await revokeNexonSession('s-out')

  fetchMock.mockResolvedValue(answer(401))
  await jsonCall('/sync/push', { method: 'POST', headers: { Authorization: 'Bearer s-out' } })

  expect(reporter).not.toHaveBeenCalled()
})
