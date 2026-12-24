/**
 * 저장하기 전에 기록을 받는 문. 일부만 받은 채 전 기간을 고쳐 쓰면 받지 않은 달이 옛 값으로 남는다.
 */
import type { RecordScope } from '../../../lib/record-scope'
import { fillBeforeWrite, useFillBeforeWriteStore } from '../fill-before-write'

jest.mock('../../../storage/server-sync-scope', () => ({ getServerSyncScope: jest.fn() }))
const { getServerSyncScope } = jest.requireMock('../../../storage/server-sync-scope') as Record<string, jest.Mock>
jest.mock('../fill', () => ({ fillRecords: jest.fn() }))
const { fillRecords } = jest.requireMock('../fill') as Record<string, jest.Mock>
const mockShowError = jest.fn()
jest.mock('../../toast/store', () => ({ useToastStore: { getState: () => ({ showError: mockShowError }) } }))

// 2026-12-24 는 목요일이다.
const SCOPE: RecordScope = { from: '2026-12-24', weeks: [], whole: [] }
const NOVEMBER = { weeks: ['2026-11-19'], whole: [] }
const progress = () => useFillBeforeWriteStore.getState().progress

beforeEach(() => {
  mockShowError.mockReset()
  getServerSyncScope.mockReset().mockResolvedValue(SCOPE)
  fillRecords.mockReset().mockResolvedValue(undefined)
})

it('받는 동안 받은 줄 수를 알리고, 다 받으면 창을 내린 뒤 참이다', async () => {
  fillRecords.mockImplementation(async (_need, onProgress) => {
    expect(progress()).toEqual({ done: 0, total: 0 })
    onProgress(120, 400)
    expect(progress()).toEqual({ done: 120, total: 400 })
  })

  await expect(fillBeforeWrite(NOVEMBER)).resolves.toBe(true)

  expect(progress()).toBeNull()
})

it('받지 못하면 토스트로 말하고 거짓이다', async () => {
  fillRecords.mockRejectedValue(new Error('응답 없음'))

  await expect(fillBeforeWrite('all')).resolves.toBe(false)

  expect(mockShowError).toHaveBeenCalledWith('작업을 마치지 못했습니다')
  expect(progress()).toBeNull()
})

it('전부 받은 기기와 이미 받은 주는 창을 세우지 않고 참이다', async () => {
  await expect(fillBeforeWrite({ weeks: ['2026-12-24'], whole: [] })).resolves.toBe(true)
  getServerSyncScope.mockResolvedValue(null)
  await expect(fillBeforeWrite('all')).resolves.toBe(true)

  expect(fillRecords).not.toHaveBeenCalled()
})
