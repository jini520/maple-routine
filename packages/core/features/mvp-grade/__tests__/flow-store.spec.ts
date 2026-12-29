// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))
jest.mock('../../../storage/character-selection', () => ({ getTrackedCharacterOcids: jest.fn() }))
jest.mock('../../../storage/character-accounts', () => ({ getCharacterAccountSightings: jest.fn() }))
jest.mock('../../../storage/mvp-grades', () => ({ getMvpGradeHistories: jest.fn(), replaceMvpGradeHistory: jest.fn() }))
jest.mock('../../../storage/mvp-grade-prefs', () => ({
  getMvpWeeklyCheckOff: jest.fn(),
  getMvpLastCheckedWeek: jest.fn(),
  getMvpBulkApplyAsked: jest.fn(),
  setMvpWeeklyCheckOff: jest.fn(),
  setMvpLastCheckedWeek: jest.fn(),
  setMvpBulkApplyAsked: jest.fn(),
}))
jest.mock('../../../storage/income', () => ({ getBulkFeeIncomeRecords: jest.fn() }))
jest.mock('../../../storage/boss-drops', () => ({
  // 실물과 같은 값이어야 호출 단언이 맞는다. 목이 안 내주면 `undefined` 가 흐른다.
  NO_WORLD: { name: null, key: null }, getBulkFeeDropRecords: jest.fn() }))
jest.mock('../../../storage/api-key', () => ({ getAuthConfig: jest.fn() }))
jest.mock('../../../storage/character-profiles', () => ({ getCharacterProfiles: jest.fn() }))
// 계정마다 받는 함수는 진짜처럼 계정 하나씩 `fetchCharacterListCached` 로 받는다. 몇 번 받았는지를 그쪽에서 센다.
jest.mock('../character-list', () => {
  const fetchCharacterListCached = jest.fn()
  return {
    fetchCharacterListCached,
    fetchCharacterListsCached: jest.fn((credentials: unknown[]) =>
      Promise.all(
        credentials.map(async (credential) => {
          try {
            return { credential, accounts: await fetchCharacterListCached(credential), error: null }
          } catch (error) {
            return { credential, accounts: null, error }
          }
        }),
      ),
    ),
  }
})
jest.mock('../after-change', () => ({ afterGradeChange: jest.fn() }))
jest.mock('../receive-records', () => ({ receiveRecordsFrom: jest.fn() }))
jest.mock('../../server-sync/fill-before-write', () => ({ fillBeforeWrite: jest.fn() }))
jest.mock('../../server-sync/record-summary', () => ({ askRecordSummary: jest.fn() }))
jest.mock('../../../storage/server-sync-scope', () => ({ getServerSyncScope: jest.fn() }))

import { getTrackedCharacterOcids } from '../../../storage/character-selection'
import { getCharacterAccountSightings } from '../../../storage/character-accounts'
import { getMvpGradeHistories, replaceMvpGradeHistory } from '../../../storage/mvp-grades'
import * as prefs from '../../../storage/mvp-grade-prefs'
import { getBulkFeeIncomeRecords } from '../../../storage/income'
import { getBulkFeeDropRecords } from '../../../storage/boss-drops'
import { getAuthConfig } from '../../../storage/api-key'
import { getCharacterProfiles } from '../../../storage/character-profiles'
import { fetchCharacterListCached } from '../character-list'
import { afterGradeChange } from '../after-change'
import { receiveRecordsFrom } from '../receive-records'
import { fillBeforeWrite } from '../../server-sync/fill-before-write'
import { askRecordSummary } from '../../server-sync/record-summary'
import { getServerSyncScope } from '../../../storage/server-sync-scope'
import { useMvpAskStore } from '../flow-store'

const m = (fn: unknown) => fn as jest.Mock
// 2026-09-22(화) 는 9/17 주다
const NOW = new Date('2026-09-22T03:00:00Z')

beforeEach(() => {
  jest.clearAllMocks()
  useMvpAskStore.setState({ ask: null, accounts: [] })
  m(getTrackedCharacterOcids).mockResolvedValue(['a1'])
  m(getCharacterAccountSightings).mockResolvedValue([
    { ocid: 'a1', name: '에이', accountId: 'A', firstSeenOn: '2026-09-01', lastSeenOn: '2026-09-22' },
  ])
  m(getMvpGradeHistories).mockResolvedValue(new Map())
  m(prefs.getMvpWeeklyCheckOff).mockResolvedValue(false)
  m(prefs.getMvpLastCheckedWeek).mockResolvedValue(null)
  m(prefs.getMvpBulkApplyAsked).mockResolvedValue(false)
  m(getBulkFeeIncomeRecords).mockResolvedValue([{ id: 'x' }])
  m(getBulkFeeDropRecords).mockResolvedValue([])
  m(getAuthConfig).mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key', loginId: null }] })
  m(fetchCharacterListCached).mockResolvedValue([
    { accountId: 'A', characters: [{ ocid: 'a1', name: '에이', world: '스카니아', worldKey: 'scania', jobClass: '비숍', level: 280 }] },
  ])
  m(getCharacterProfiles).mockResolvedValue(new Map())
  m(afterGradeChange).mockResolvedValue(undefined)
  m(receiveRecordsFrom).mockResolvedValue(true)
  m(fillBeforeWrite).mockResolvedValue(true)
  m(getServerSyncScope).mockResolvedValue(null)
  m(askRecordSummary).mockResolvedValue(null)
})

// 처음 로그인한 기기에는 이번 주의 기록만 있다. 한 번 고르면 다시 묻지 않아, 기기의 기록만 보면 지난 기록에 적용할 기회가 없다.
describe('일부만 받은 기기의 일괄 적용', () => {
  const counts = { bossClears: 3, bossDrops: 0, cashbookEntries: 0, enhancementDays: 0 }
  const bulk = () => {
    const { ask } = useMvpAskStore.getState()
    return ask !== null && ask.kind !== 'weekly' && ask.bulk
  }

  beforeEach(() => {
    m(getBulkFeeIncomeRecords).mockResolvedValue([])
    m(getServerSyncScope).mockResolvedValue({ from: '2026-09-17', weeks: [], whole: [] })
  })

  it.each([
    ['드롭이 있으면', { ...counts, bossDrops: 1 }],
    ['가계부 기록이 있으면', { ...counts, cashbookEntries: 1 }],
  ])('서버에 %s 체크박스를 세운다. 고르기는 그 답을 기다리지 않고 먼저 선다', async (_name, held) => {
    let answer = (): void => undefined
    m(askRecordSummary).mockReturnValue(new Promise((resolve) => (answer = () => resolve({ counts: held }))))

    const evaluating = useMvpAskStore.getState().evaluate(NOW)
    await new Promise((resolve) => setImmediate(resolve))
    expect(useMvpAskStore.getState().ask).toMatchObject({ kind: 'select', bulk: false })
    answer()
    await evaluating

    expect(bulk()).toBe(true)
  })

  it('답이 오기 전에 고르기를 마쳤으면 모달을 다시 띄우지 않는다', async () => {
    let answer = (): void => undefined
    m(askRecordSummary).mockReturnValue(new Promise((resolve) => (answer = () => resolve({ counts: { ...counts, bossDrops: 1 } }))))
    const evaluating = useMvpAskStore.getState().evaluate(NOW)
    await new Promise((resolve) => setImmediate(resolve))

    await useMvpAskStore.getState().complete({ choices: [], weeklyOff: false, bulkApply: false }, NOW)
    answer()
    await evaluating

    expect(useMvpAskStore.getState().ask).toBeNull()
  })

  it('처치만 있거나 서버가 답하지 않으면 세우지 않는다', async () => {
    m(askRecordSummary).mockResolvedValue({ counts })
    await useMvpAskStore.getState().evaluate(NOW)
    expect(bulk()).toBe(false)

    useMvpAskStore.setState({ ask: null, accounts: [] })
    m(askRecordSummary).mockResolvedValue(null)
    await useMvpAskStore.getState().evaluate(NOW)
    expect(bulk()).toBe(false)
  })

  it('전부 받은 기기는 서버에 묻지 않는다', async () => {
    m(getServerSyncScope).mockResolvedValue(null)
    await useMvpAskStore.getState().evaluate(NOW)

    expect(bulk()).toBe(false)
    expect(askRecordSummary).not.toHaveBeenCalled()
  })
})

describe('ID 표시를 기다리지 않는다', () => {
  /**
   * 고를 ID 는 **로컬로 이미 확정**된다(추적 캐릭터 + 소속 기록). 표시(닉네임 · 초상)만 넥슨
   * `character/list` 에서 오고, 못 받으면 화면이 `메이플 ID` 로 폴백한다.
   *
   * 그것을 기다린 뒤에 한 번만 알리면, 망이 느린 사용자는 온보딩에서 전면 스피너를 10초까지 본다
   * (조회 상한이 10초이고 재시도가 없다).
   */
  it('목록이 오기 전에 카드가 먼저 선다', async () => {
    let 목록도착 = (): void => undefined
    m(fetchCharacterListCached).mockImplementation(
      () => new Promise((resolve) => (목록도착 = () => resolve([]))),
    )

    const 회차 = useMvpAskStore.getState().evaluate(NOW)
    try {
      // 로컬 읽기가 다 끝나도록 한 바퀴 돌린다. 네트워크는 아직 안 왔다.
      await new Promise((resolve) => setImmediate(resolve))

      const 먼저 = useMvpAskStore.getState()
      expect(먼저.ask).not.toBeNull()
      expect(먼저.accounts.map((account) => account.accountId)).toEqual(['A'])
      // 표시는 아직 없다. 화면은 `메이플 ID` 로 그린다.
      expect(먼저.accounts[0]?.summary).toBeNull()
    } finally {
      // 단언이 던져도 놓아 준다. 안 놓으면 단일 비행 guard 가 남아 뒤 테스트가 전부 멈춘다.
      목록도착()
      await 회차
    }
  })

  it('목록이 오면 그 자리에 표시가 채워진다', async () => {
    await useMvpAskStore.getState().evaluate(NOW)

    expect(useMvpAskStore.getState().accounts[0]?.summary).not.toBeNull()
  })

  it('목록을 못 받아도 카드는 선다', async () => {
    m(fetchCharacterListCached).mockRejectedValue(new Error('offline'))

    await useMvpAskStore.getState().evaluate(NOW)

    const { ask, accounts } = useMvpAskStore.getState()
    expect(ask).not.toBeNull()
    expect(accounts.map((account) => account.accountId)).toEqual(['A'])
  })
})

describe('evaluate', () => {
  it('처음이면 추적 캐릭터의 ID 로 고르기를 열고 ID 표시를 채운다', async () => {
    await useMvpAskStore.getState().evaluate(NOW)

    const { ask, accounts } = useMvpAskStore.getState()
    expect(ask).toEqual({ kind: 'select', accountIds: ['A'], bulk: true })
    expect(accounts[0]).toMatchObject({ accountId: 'A', currentGrade: null })
    expect(accounts[0].summary?.representative.name).toBe('에이')
  })

  it('물을 것이 없으면 모달을 안 연다', async () => {
    m(getMvpGradeHistories).mockResolvedValue(new Map([['A', [{ startDate: '2026-09-10', grade: 'gold' }]]]))
    m(prefs.getMvpLastCheckedWeek).mockResolvedValue('2026-09-17')

    await useMvpAskStore.getState().evaluate(NOW)

    expect(useMvpAskStore.getState().ask).toBeNull()
    expect(fetchCharacterListCached).not.toHaveBeenCalled()
  })
})

describe('evaluate 가드', () => {
  it('저장된 직접 바꾸기 값을 함께 준다. 새 ID 흐름이 그 체크박스를 끄지 않게', async () => {
    m(getMvpGradeHistories).mockResolvedValue(new Map([['B', [{ startDate: '2026-09-10', grade: 'gold' }]]]))
    m(getTrackedCharacterOcids).mockResolvedValue(['a1', 'b1'])
    m(getCharacterAccountSightings).mockResolvedValue([
      { ocid: 'a1', name: '에이', accountId: 'A', firstSeenOn: '2026-09-01', lastSeenOn: '2026-09-22' },
      { ocid: 'b1', name: '비', accountId: 'B', firstSeenOn: '2026-09-01', lastSeenOn: '2026-09-22' },
    ])
    m(prefs.getMvpWeeklyCheckOff).mockResolvedValue(true)

    await useMvpAskStore.getState().evaluate(NOW)

    expect(useMvpAskStore.getState().ask?.kind).toBe('newId')
    expect(useMvpAskStore.getState().weeklyOff).toBe(true)
  })

  it('모달이 떠 있으면 다시 안 잰다', async () => {
    const ask = { kind: 'select' as const, accountIds: ['A'], bulk: false }
    useMvpAskStore.setState({ ask })

    await useMvpAskStore.getState().evaluate(NOW)

    expect(getTrackedCharacterOcids).not.toHaveBeenCalled()
    expect(useMvpAskStore.getState().ask).toBe(ask)
  })

  it('겹쳐 불러도 목록은 한 번만 받는다', async () => {
    await Promise.all([useMvpAskStore.getState().evaluate(NOW), useMvpAskStore.getState().evaluate(NOW)])

    expect(fetchCharacterListCached).toHaveBeenCalledTimes(1)
  })
})

describe('complete', () => {
  it('고른 등급을 그 주부터 적고, 이번 주를 확인한 주로 남긴다', async () => {
    await useMvpAskStore.getState().evaluate(NOW)

    await useMvpAskStore.getState().complete(
      { choices: [{ accountId: 'A', grade: 'diamond', startDate: '2026-09-10', changed: true }], weeklyOff: false, bulkApply: false },
      NOW,
    )

    expect(replaceMvpGradeHistory).toHaveBeenCalledWith('A', [{ startDate: '2026-09-10', grade: 'diamond' }], NOW.toISOString(), mockSession)
    expect(prefs.setMvpLastCheckedWeek).toHaveBeenCalledWith('2026-09-17', mockSession)
    // 첫 흐름이라 끝나지 않은 작업 표시를 적은 뒤 일괄 적용을 물었다고 적는다
    expect(afterGradeChange).toHaveBeenCalledWith({ bulkApply: false, onRecorded: prefs.setMvpBulkApplyAsked })
    expect(useMvpAskStore.getState().ask).toBeNull()
  })

  it('기록을 받지 못하면 아무것도 적지 않고 모달을 남긴다. 등급은 바뀐 날부터, 일괄 적용은 전부 받는다', async () => {
    await useMvpAskStore.getState().evaluate(NOW)
    const choices = [{ accountId: 'A', grade: 'diamond' as const, startDate: '2026-09-10', changed: true }]

    m(receiveRecordsFrom).mockResolvedValue(false)
    await expect(useMvpAskStore.getState().complete({ choices, weeklyOff: false, bulkApply: false }, NOW)).resolves.toBe(false)
    expect(receiveRecordsFrom).toHaveBeenCalledWith('2026-09-10', NOW)

    m(fillBeforeWrite).mockResolvedValue(false)
    await expect(useMvpAskStore.getState().complete({ choices, weeklyOff: false, bulkApply: true }, NOW)).resolves.toBe(false)
    expect(fillBeforeWrite).toHaveBeenCalledWith('all')

    expect(replaceMvpGradeHistory).not.toHaveBeenCalled()
    expect(useMvpAskStore.getState().ask).not.toBeNull()
  })

  it('작업을 돌리기 전에 모달을 닫는다', async () => {
    await useMvpAskStore.getState().evaluate(NOW)
    m(afterGradeChange).mockImplementation(async () => {
      expect(useMvpAskStore.getState().ask).toBeNull()
    })

    await useMvpAskStore.getState().complete(
      { choices: [{ accountId: 'A', grade: 'gold', startDate: '2026-09-17', changed: true }], weeklyOff: false, bulkApply: false },
      NOW,
    )

    expect(afterGradeChange).toHaveBeenCalled()
  })

  it('일괄 적용을 켰으면 지난 기록에 수수료를 붙인다', async () => {
    await useMvpAskStore.getState().evaluate(NOW)

    await useMvpAskStore.getState().complete(
      { choices: [{ accountId: 'A', grade: 'silver', startDate: '2026-09-17', changed: true }], weeklyOff: true, bulkApply: true },
      NOW,
    )

    expect(afterGradeChange).toHaveBeenCalledWith({ bulkApply: true, onRecorded: prefs.setMvpBulkApplyAsked })
    expect(prefs.setMvpWeeklyCheckOff).toHaveBeenCalledWith(true, mockSession)
  })

  it('주간 확인에서 안 바꾼 ID 는 이력을 안 건드린다', async () => {
    m(getMvpGradeHistories).mockResolvedValue(new Map([['A', [{ startDate: '2026-09-10', grade: 'gold' }]]]))
    m(prefs.getMvpLastCheckedWeek).mockResolvedValue('2026-09-10')
    await useMvpAskStore.getState().evaluate(NOW)
    expect(useMvpAskStore.getState().ask).toEqual({ kind: 'weekly', accountIds: ['A'] })

    await useMvpAskStore.getState().complete(
      { choices: [{ accountId: 'A', grade: 'gold', startDate: '2026-09-17', changed: false }], weeklyOff: false, bulkApply: false },
      NOW,
    )

    expect(replaceMvpGradeHistory).not.toHaveBeenCalled()
    expect(prefs.setMvpLastCheckedWeek).toHaveBeenCalledWith('2026-09-17', mockSession)
    // 주간 확인은 일괄 적용을 묻는 흐름이 아니다
    expect(afterGradeChange).toHaveBeenCalledWith({ bulkApply: false, onRecorded: undefined })
  })

  it('지난 기록이 없어 체크박스가 안 섰어도 첫 흐름을 마치면 다시 안 묻는다', async () => {
    m(getBulkFeeIncomeRecords).mockResolvedValue([])
    await useMvpAskStore.getState().evaluate(NOW)
    expect(useMvpAskStore.getState().ask).toMatchObject({ bulk: false })

    await useMvpAskStore.getState().complete(
      { choices: [{ accountId: 'A', grade: 'normal', startDate: '2026-09-17', changed: true }], weeklyOff: false, bulkApply: false },
      NOW,
    )

    expect(afterGradeChange).toHaveBeenCalledWith({ bulkApply: false, onRecorded: prefs.setMvpBulkApplyAsked })
  })
})
