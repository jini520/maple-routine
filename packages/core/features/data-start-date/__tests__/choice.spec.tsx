/**
 * 기록 시작일에서 고를 수 있는 날. 손입력보다 늦은 날을 고르게 두면 손으로 적은 기록이 숨는다.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native'

import { useDataStartChoice } from '../choice'

jest.mock('../../../lib/scheduler/reset-clock', () => ({
  ...jest.requireActual('../../../lib/scheduler/reset-clock'),
  getCurrentKstDateKey: () => '2026-12-26',
}))
jest.mock('../../../storage/data-start-date', () => ({ getEarliestHandEntries: jest.fn() }))
const { getEarliestHandEntries } = jest.requireMock('../../../storage/data-start-date') as Record<string, jest.Mock>
jest.mock('../../../storage/server-sync-scope', () => ({ getServerSyncScope: jest.fn() }))
const { getServerSyncScope } = jest.requireMock('../../../storage/server-sync-scope') as Record<string, jest.Mock>
jest.mock('../../server-sync/record-summary', () => ({ fetchRecordSummary: jest.fn() }))
const { fetchRecordSummary } = jest.requireMock('../../server-sync/record-summary') as Record<string, jest.Mock>
const mockShowError = jest.fn()
jest.mock('../../toast/store', () => ({ useToastStore: { getState: () => ({ showError: mockShowError }) } }))

const summary = (cashbookDate: string | null, bossDate: string | null) => ({ earliestHandEntries: { cashbookDate, bossDate } })

beforeEach(() => {
  mockShowError.mockReset()
  getEarliestHandEntries.mockReset().mockResolvedValue({ cashbookDateKey: '2026-12-25', bossDateKey: null })
  getServerSyncScope.mockReset().mockResolvedValue({ from: '2026-12-24', weeks: [], whole: [] })
  fetchRecordSummary.mockReset()
})

it('일부만 받은 기기는 서버의 가장 이른 손입력으로 막는다. 기기의 것이 더 이르면 그것이다', async () => {
  fetchRecordSummary.mockResolvedValue(summary('2026-03-04', null))
  const fromServer = await renderHook(() => useDataStartChoice(null))
  await waitFor(() => expect(fromServer.result.current.range?.max).toBe('2026-03-04'))

  getEarliestHandEntries.mockResolvedValue({ cashbookDateKey: '2026-02-05', bossDateKey: null })
  const fromDevice = await renderHook(() => useDataStartChoice(null))
  await waitFor(() => expect(fromDevice.result.current.range?.max).toBe('2026-02-05'))
})

it('서버가 답하지 않으면 손입력이 없는 것으로 보지 않는다. 다시 물어 받지 못하면 토스트로 말하고, 받으면 고를 수 있다', async () => {
  fetchRecordSummary.mockResolvedValue(null)
  const { result } = await renderHook(() => useDataStartChoice(null))
  await waitFor(() => expect(result.current.failed).toBe(true))
  expect(result.current.range).toBeNull()

  await act(async () => expect(await result.current.askRange()).toBe(false))
  expect(mockShowError).toHaveBeenCalledWith('기록을 불러오지 못했습니다')

  fetchRecordSummary.mockResolvedValue(summary('2026-03-04', null))
  await act(async () => expect(await result.current.askRange()).toBe(true))
  expect(result.current).toMatchObject({ failed: false, range: { max: '2026-03-04' } })
})

it('전부 받은 기기는 서버에 묻지 않는다', async () => {
  getServerSyncScope.mockResolvedValue(null)
  const { result } = await renderHook(() => useDataStartChoice(null))

  await waitFor(() => expect(result.current.range).not.toBeNull())
  expect(fetchRecordSummary).not.toHaveBeenCalled()
})
