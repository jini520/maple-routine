/**
 * 등급을 고치기 전에 받을 기록. 받지 않은 달의 자동 수수료는 다시 세지 못해 옛 등급으로 남는다.
 */
import { receiveRecordsFrom } from '../receive-records'

jest.mock('../../server-sync/fill-before-write', () => ({ fillBeforeWrite: jest.fn(async () => true) }))
const { fillBeforeWrite } = jest.requireMock('../../server-sync/fill-before-write') as Record<string, jest.Mock>
jest.mock('../../../storage/server-sync-scope', () => ({ getServerSyncScope: jest.fn() }))
const { getServerSyncScope } = jest.requireMock('../../../storage/server-sync-scope') as Record<string, jest.Mock>

// 2026-12-24 는 목요일이다.
const NOW = new Date('2026-12-26T12:00:00+09:00')

beforeEach(() => {
  fillBeforeWrite.mockClear()
  getServerSyncScope.mockReset().mockResolvedValue({ from: '2026-12-24', weeks: [], whole: [] })
})

it('고친 등급이 적용되는 첫 날의 주부터 이번 주까지와 가계부 묶음을 받는다', async () => {
  await expect(receiveRecordsFrom('2026-12-12', NOW)).resolves.toBe(true)

  expect(fillBeforeWrite).toHaveBeenCalledWith({ weeks: ['2026-12-10', '2026-12-17', '2026-12-24'], whole: ['cashbook'] })
})

// 그 날 뒤의 가계부 기록은 로그인할 때 받았다. 매주 목요일의 등급 확인이 여기에 든다.
it('처음 받은 주 안에서 바뀌거나 바뀐 등급이 없으면 받지 않는다', async () => {
  await expect(receiveRecordsFrom('2026-12-24', NOW)).resolves.toBe(true)
  await expect(receiveRecordsFrom(null, NOW)).resolves.toBe(true)
  getServerSyncScope.mockResolvedValue(null)
  await expect(receiveRecordsFrom('2026-01-01', NOW)).resolves.toBe(true)

  expect(fillBeforeWrite).not.toHaveBeenCalled()
})
