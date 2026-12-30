// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))
jest.mock('../../../storage/character-selection', () => ({ getTrackedCharacterOcids: jest.fn() }))
jest.mock('../../../storage/character-accounts', () => ({ getCharacterAccountSightings: jest.fn() }))
jest.mock('../../../storage/mvp-grades', () => ({ getMvpGradeHistories: jest.fn() }))
jest.mock('../../../storage/mvp-grade-prefs', () => ({ getMvpWeeklyCheckOff: jest.fn(), setMvpWeeklyCheckOff: jest.fn() }))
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

import { getTrackedCharacterOcids } from '../../../storage/character-selection'
import { getCharacterAccountSightings } from '../../../storage/character-accounts'
import { getMvpGradeHistories } from '../../../storage/mvp-grades'
import { getMvpWeeklyCheckOff, setMvpWeeklyCheckOff } from '../../../storage/mvp-grade-prefs'
import { getAuthConfig } from '../../../storage/api-key'
import { getCharacterProfiles } from '../../../storage/character-profiles'
import { fetchCharacterListCached } from '../character-list'
import { useMvpGradeSettingsStore } from '../settings-store'

const m = (fn: unknown) => fn as jest.Mock

beforeEach(() => {
  jest.clearAllMocks()
  useMvpGradeSettingsStore.setState({ status: 'idle', accounts: [], weeklyOff: false })
  m(getTrackedCharacterOcids).mockResolvedValue(['a1'])
  m(getCharacterAccountSightings).mockResolvedValue([
    { ocid: 'a1', name: '에이', accountId: 'A', firstSeenOn: '2026-09-01', lastSeenOn: '2026-09-22' },
  ])
  m(getMvpGradeHistories).mockResolvedValue(
    new Map([
      ['A', [{ startDate: '2026-09-17', grade: 'diamond' }]],
      ['B', [{ startDate: '2026-01-01', grade: 'gold' }]],
    ]),
  )
  m(getMvpWeeklyCheckOff).mockResolvedValue(true)
  m(getAuthConfig).mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key', loginId: null }] })
  m(fetchCharacterListCached).mockResolvedValue([
    { accountId: 'A', characters: [{ ocid: 'a1', name: '에이', world: '스카니아', worldKey: 'scania', jobClass: '비숍', level: 280 }] },
  ])
  m(getCharacterProfiles).mockResolvedValue(new Map())
})

describe('useMvpGradeSettingsStore', () => {
  it('추적 캐릭터의 ID 가 먼저 서고, 이력만 남은 ID 가 뒤에 선다', async () => {
    await useMvpGradeSettingsStore.getState().load()

    const { status, accounts, weeklyOff } = useMvpGradeSettingsStore.getState()
    expect(status).toBe('ready')
    expect(accounts?.map((account) => account.accountId)).toEqual(['A', 'B'])
    expect(accounts?.[0].summary?.representative.name).toBe('에이')
    expect(accounts?.[1].summary).toBeNull()
    expect(accounts?.[1].history).toEqual([{ startDate: '2026-01-01', grade: 'gold' }])
    expect(weeklyOff).toBe(true)
  })

  it('읽지 못하면 빈 목록이 아니라 실패다', async () => {
    m(getMvpGradeHistories).mockRejectedValue(new Error('db'))

    await useMvpGradeSettingsStore.getState().load()

    expect(useMvpGradeSettingsStore.getState().status).toBe('failed')
  })

  it('매주 등급 확인 스위치는 저장값의 반대다', async () => {
    await useMvpGradeSettingsStore.getState().setWeeklyCheck(false)

    expect(setMvpWeeklyCheckOff).toHaveBeenCalledWith(true, mockSession)
    expect(useMvpGradeSettingsStore.getState().weeklyOff).toBe(true)
  })
})
