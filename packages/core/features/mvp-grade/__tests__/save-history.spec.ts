// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))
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

  expect(replaceMvpGradeHistory).toHaveBeenCalledWith('A', NEXT, NOW.toISOString(), mockSession)
  expect(shownHistory()).toEqual(NEXT)
  expect(afterGradeChange).toHaveBeenCalledWith()
})

// 저장하면 받지 않은 달의 수수료가 옛 등급으로 남는다. 던져야 부른 시트가 닫히지 않는다.
it('고친 등급이 적용되는 기록을 받지 못하면 등급을 적지 않고 던진다', async () => {
  m(receiveRecordsFrom).mockResolvedValueOnce(false)

  await expect(saveMvpGradeHistory('A', NEXT, NOW)).rejects.toThrow()

  expect(receiveRecordsFrom).toHaveBeenCalledWith('2026-09-10', NOW)
  expect(replaceMvpGradeHistory).not.toHaveBeenCalled()
  expect(shownHistory()).toEqual(BEFORE)
  expect(afterGradeChange).not.toHaveBeenCalled()
})

it('적지 못하면 알리고 던지며 화면 값은 그대로 둔다', async () => {
  m(replaceMvpGradeHistory).mockRejectedValueOnce(new Error('db'))

  await expect(saveMvpGradeHistory('A', [], NOW)).rejects.toThrow('db')

  expect(showError).toHaveBeenCalledWith('등급 기록을 저장하지 못했습니다')
  expect(shownHistory()).toEqual(BEFORE)
  expect(afterGradeChange).not.toHaveBeenCalled()
})
