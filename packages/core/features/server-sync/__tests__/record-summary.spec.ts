/**
 * 받지 않은 기록의 요약을 받는 쿼리. 못 받은 것을 기록이 없는 것으로 읽으면 화살표가 막히고 데이터 삭제가 0건이라고 적는다.
 */
import { onlineManager } from '@tanstack/react-query'

import type { SyncSummary } from '../../../server/sync'
import { queryClient } from '../../query/client'
import { askRecordSummary, cachedRecordSummary, fetchRecordSummary } from '../record-summary'

jest.mock('../../../server/sync', () => ({ fetchSyncSummary: jest.fn() }))
jest.mock('../../auth/server-identity', () => ({ serverIdentityHeaders: jest.fn() }))
const { fetchSyncSummary } = jest.requireMock('../../../server/sync') as Record<string, jest.Mock>
const { serverIdentityHeaders } = jest.requireMock('../../auth/server-identity') as Record<string, jest.Mock>

const SUMMARY: SyncSummary = {
  periods: {},
  counts: { bossClears: 1, bossDrops: 0, cashbookEntries: 0, enhancementDays: 0 },
  earliestHandEntries: { cashbookDate: null, bossDate: null },
}

beforeEach(() => {
  queryClient.clear()
  serverIdentityHeaders.mockReset().mockResolvedValue({ 'x-maple-id-hash': 'h' })
  fetchSyncSummary.mockReset().mockResolvedValue(SUMMARY)
})

it('한 번 받은 요약은 다시 묻지 않고, 새로 물으면 받아 둔 것을 갈아 끼운다', async () => {
  expect(cachedRecordSummary()).toBeNull()
  expect(await askRecordSummary()).toEqual(SUMMARY)
  expect(await askRecordSummary()).toEqual(SUMMARY)
  expect(fetchSyncSummary).toHaveBeenCalledTimes(1)

  const next = { ...SUMMARY, counts: { ...SUMMARY.counts, bossClears: 2 } }
  fetchSyncSummary.mockResolvedValue(next)
  expect(await fetchRecordSummary()).toEqual(next)
  expect(cachedRecordSummary()).toEqual(next)
})

it('응답이 없거나 신원이 없으면 `null` 이고, 다음에 다시 묻는다', async () => {
  fetchSyncSummary.mockResolvedValueOnce(null)
  expect(await askRecordSummary()).toBeNull()

  serverIdentityHeaders.mockResolvedValueOnce(null)
  expect(await askRecordSummary()).toBeNull()
  expect(fetchSyncSummary).toHaveBeenCalledTimes(1)

  expect(await askRecordSummary()).toEqual(SUMMARY)
})

// react-query 는 오프라인이면 요청을 미루고 실패도 알리지 않는다. 화살표를 눌러도 연결될 때까지 아무 일이 없다.
it('오프라인이어도 미루지 않고 받지 못했다고 답한다', async () => {
  onlineManager.setOnline(false)
  fetchSyncSummary.mockResolvedValue(null)
  try {
    expect(await askRecordSummary()).toBeNull()
  } finally {
    onlineManager.setOnline(true)
  }
})
