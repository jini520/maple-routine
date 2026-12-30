// 서버가 들일 때까지 우리 서버로 가는 요청을 멈추는 곳.
//
// 여기가 지키는 것은 **기다린 뒤에 시간 제한이 시작하는 것**이다. 먼저 시작하면 대기실에서 기다리는 동안 요청이 시간 제한에
// 걸려 실패로 적힌다.
import { admitServerCalls, holdServerCalls, whenAdmitted } from '../admission'
import { fetchSettlement } from '../settlement'

beforeEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
  admitServerCalls()
})

it('멈추지 않았으면 바로 지나가고, 멈춘 동안의 호출은 들일 때 함께 지나간다', async () => {
  await whenAdmitted()
  holdServerCalls()
  const passed: number[] = []
  void whenAdmitted().then(() => passed.push(1))
  void whenAdmitted().then(() => passed.push(2))
  await Promise.resolve()

  const whileHeld = [...passed]
  admitServerCalls()
  await Promise.resolve()

  expect([whileHeld, passed]).toEqual([[], [1, 2]])
})

it('멈춘 동안의 요청은 시간 제한보다 오래 기다려도 들인 뒤에 보내 답을 받는다', async () => {
  jest.useFakeTimers()
  const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(
    async (_url, init) =>
      new Promise((resolve, reject) => {
        if (init?.signal?.aborted) reject(new Error('이미 끊김'))
        init?.signal?.addEventListener('abort', () => reject(new Error('끊김')))
        resolve({ ok: true, status: 200, json: async () => ({ settling: false, startedAt: null }) } as Response)
      }),
  )
  holdServerCalls()

  const pending = fetchSettlement()
  await jest.advanceTimersByTimeAsync(60_000)
  const sentWhileHeld = fetchSpy.mock.calls.length
  admitServerCalls()

  await expect(pending).resolves.toEqual({ settling: false, startedAt: null })
  expect(sentWhileHeld).toBe(0)
})
