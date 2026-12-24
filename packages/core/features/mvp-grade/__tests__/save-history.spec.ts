jest.mock('../../../storage/mvp-grades', () => ({ replaceMvpGradeHistory: jest.fn(async () => undefined) }))
jest.mock('../after-change', () => ({ afterGradeChange: jest.fn(async () => undefined) }))
jest.mock('../receive-records', () => ({ receiveRecordsFrom: jest.fn(async () => true) }))

import type { MvpGradeEntry } from '../../../lib/mvp/history'
import { replaceMvpGradeHistory } from '../../../storage/mvp-grades'
import { useToastStore } from '../../toast/store'
import { afterGradeChange } from '../after-change'
import { receiveRecordsFrom } from '../receive-records'
import { saveMvpGradeHistory } from '../save-history'
import { useMvpGradeSettingsStore } from '../settings-store'

const m = (fn: unknown) => fn as jest.Mock
const NOW = new Date('2026-09-22T03:00:00Z')
const BEFORE: MvpGradeEntry[] = [{ startDate: '2026-09-17', grade: 'diamond' }]
const NEXT: MvpGradeEntry[] = [{ startDate: '2026-09-10', grade: 'red' }]
const showError = jest.fn()

const shownHistory = (): MvpGradeEntry[] => useMvpGradeSettingsStore.getState().accounts[0].history

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ showError })
  useMvpGradeSettingsStore.setState({
    status: 'ready',
    accounts: [{ accountId: 'A', summary: null, portraitUrl: null, history: BEFORE }],
  })
})

it('이력을 적으면 화면 값을 바꾸고 자동 수수료를 다시 세는 작업을 돌린다', async () => {
  await saveMvpGradeHistory('A', NEXT, NOW)

  expect(replaceMvpGradeHistory).toHaveBeenCalledWith('A', NEXT, NOW.toISOString())
  expect(shownHistory()).toEqual(NEXT)
  expect(afterGradeChange).toHaveBeenCalledWith()
})

// 저장하면 받지 않은 달의 수수료가 옛 등급으로 남는다.
it('고친 등급이 적용되는 기록을 받지 못하면 등급을 적지 않는다', async () => {
  m(receiveRecordsFrom).mockResolvedValueOnce(false)

  await saveMvpGradeHistory('A', NEXT, NOW)

  expect(receiveRecordsFrom).toHaveBeenCalledWith('2026-09-10', NOW)
  expect(replaceMvpGradeHistory).not.toHaveBeenCalled()
  expect(shownHistory()).toEqual(BEFORE)
  expect(afterGradeChange).not.toHaveBeenCalled()
})

it('적지 못하면 알리고 화면 값은 그대로 둔다', async () => {
  m(replaceMvpGradeHistory).mockRejectedValueOnce(new Error('db'))

  await saveMvpGradeHistory('A', [], NOW)

  expect(showError).toHaveBeenCalledWith('등급 기록을 저장하지 못했습니다')
  expect(shownHistory()).toEqual(BEFORE)
  expect(afterGradeChange).not.toHaveBeenCalled()
})
