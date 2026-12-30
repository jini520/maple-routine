// 사용 로그 묶음 보내기. 탭을 닫으면서 보낸 보통 요청은 브라우저가 끊는다. `keepalive` 는 본문이 64KB 를 넘으면 요청 자체를 거절한다.
import { sendUsageEvents } from '../usage-events'
import type { UsageEvent } from '../../types/usage-event'

const fetchMock = jest.fn()

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue({ ok: true, status: 201 })
  global.fetch = fetchMock as unknown as typeof fetch
})

const screen = (name: string): UsageEvent => ({ type: 'screen', name, durationMs: 1000, at: '2026-12-25T01:00:00.000Z' })

it('64KB 아래의 묶음만 keepalive 로 보낸다', async () => {
  await sendUsageEvents({}, { platform: 'web', appVersion: '0.0.0', events: [screen('Today')] })
  await sendUsageEvents({}, { platform: 'web', appVersion: '0.0.0', events: Array.from({ length: 500 }, () => screen('x'.repeat(200))) })

  const sent = fetchMock.mock.calls.map(([, init]: [string, RequestInit]) => ({
    keepalive: init.keepalive,
    kb: new TextEncoder().encode(String(init.body)).length / 1024,
  }))
  expect(sent.map((one) => one.keepalive)).toEqual([true, false])
  expect(sent[1].kb).toBeGreaterThan(64)
})
