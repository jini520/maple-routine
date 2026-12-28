// 회귀 가드. **`seed` 와 `syncSchedules` 를 둘 다 실물로 쓴다.**
//
// 결함은 그 둘의 **결합**에 있었고(시드가 ocid 마다 회차를 동시에 내다가 단일 비행으로 서로
// 합류했고, 시드는 결과를 위치 `[0]` 로 집었다), 기존 테스트 둘은 서로의 사각을 만들고 있었다.
// `store.test.ts` 는 `seed` 를, `seed.test.ts` 는 `syncSchedules` 를 목으로 바꾼다. 그래서 여기서는
// **넥슨 계층과 저장 계층만** 목으로 두고 그 사이는 전부 실물이다.
import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import type { MapleAccount, MapleCharacter, SchedulerCharacterState } from '../../../types'

// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))
jest.mock('../../../nexon/character', () => ({
  fetchCharacterList: jest.fn(),
  fetchCharacterBasic: jest.fn(),
}))
const { fetchCharacterList: fetchCharacterListMock, fetchCharacterBasic: fetchCharacterBasicMock } = jest.requireMock('../../../nexon/character') as Record<string, jest.Mock>
jest.mock('../../../nexon/schedule', () => ({
  fetchSchedulerCharacterState: jest.fn(),
}))
const { fetchSchedulerCharacterState: fetchSchedulerCharacterStateMock } = jest.requireMock('../../../nexon/schedule') as Record<string, jest.Mock>
jest.mock('../../../storage/api-key', () => ({ getAuthConfig: jest.fn() }))
const { getAuthConfig: getAuthConfigMock } = jest.requireMock('../../../storage/api-key') as Record<string, jest.Mock>
jest.mock('../../../storage/shared-progress-cache', () => ({
  getWorldSharedProgress: jest.fn().mockResolvedValue({}),
  getAccountSharedProgress: jest.fn().mockResolvedValue({}),
  setWorldSharedProgressEntry: jest.fn().mockResolvedValue(undefined),
  setAccountSharedProgressEntry: jest.fn().mockResolvedValue(undefined),
  splitWorldSharedProgress: jest.fn().mockResolvedValue(undefined),
}))
// 병합은 이 파일이 검증할 대상이 아니다. fresh 를 그대로 통과시킨다.
jest.mock('../../../lib/scheduler/scheduler-merge', () => ({ mergeSchedulerState: jest.fn() }))
const { mergeSchedulerState: mergeSchedulerStateMock } = jest.requireMock('../../../lib/scheduler/scheduler-merge') as Record<string, jest.Mock>
jest.mock('../../../storage/manual-tracked-content', () => ({
  setManualTrackedContent: jest.fn(),
}))
const { setManualTrackedContent: setManualTrackedContentMock } = jest.requireMock('../../../storage/manual-tracked-content') as Record<string, jest.Mock>
jest.mock('../../../storage/character-selection', () => ({
  getTrackedCharacterOcids: jest.fn(),
  // 동기화 회차가 대표 하나의 5분 가드를 건너뛰려고 읽는다. 이 스위트의 주제는 아니지만
  // 없으면 회차 자체가 못 돈다.
  getRepresentativeCharacter: jest.fn().mockResolvedValue(null),
}))
const { getTrackedCharacterOcids: getTrackedCharacterOcidsMock } = jest.requireMock('../../../storage/character-selection') as Record<string, jest.Mock>
jest.mock('../../../storage/tracking-mode', () => ({
  getTrackingMode: jest.fn(),
  setTrackingMode: jest.fn(),
}))
const { getTrackingMode: getTrackingModeMock, setTrackingMode: setTrackingModeMock } = jest.requireMock('../../../storage/tracking-mode') as Record<string, jest.Mock>

import { queryClient } from '../../query/client'
import { resetSyncSingleFlightForTests } from '../../schedule-sync/schedule-sync'
import { useTrackingModeStore } from '../store'
import { findContent } from '../../../lib/scheduler/contents'

// ocid 마다 **다른** 일일 컨텐츠가 등록돼 있다. 오염되면 서로 구분된다. 셋 다 mockCharacter 범위
// 항목이라(`getShareScope`) 선채움(`fillMissingSections`)이 안 돌고, 캐릭터당 호출이 정확히 1회다.
const REGISTERED_DAILY: Record<string, string> = {
  'ocid-a': 'daily_quest_lacheln',
  'ocid-b': 'daily_quest_road_of_vanishing',
  'ocid-c': 'daily_quest_chew_chew',
}
const TRACKED = Object.keys(REGISTERED_DAILY)

function mockCharacter(ocid: string): MapleCharacter {
  return { ocid, name: `캐릭터-${ocid}`, world: '베라', worldKey: 'bera', jobClass: '렌', level: 200 }
}

function account(accountId: string, characters: MapleCharacter[]): MapleAccount {
  return { accountId, characters }
}

function stateFor(ocid: string): SchedulerCharacterState {
  return {
    asOf: '2026-08-18T00:00+09:00',
    characterName: `캐릭터-${ocid}`,
    world: '베라',
    worldKey: 'bera',
    level: 200,
    jobClass: '렌',
    dailyContents: [
      {
        contentKey: REGISTERED_DAILY[ocid],
        apiName: findContent(REGISTERED_DAILY[ocid])!.content_name,
        kind: 'contents',
        isRegistered: true,
        nowCount: 0,
        maxCount: 1,
        questState: null,
      },
    ],
    weeklyContents: [],
    bossContents: [],
    isDailyStale: false,
    isWeeklyStale: false,
    isWeeklyBossStale: false,
    isMonthlyBossStale: false,
  }
}

beforeEach(() => {
  installFakePreferences()
  // `character/list` 가 5분 동안 쿼리 캐시에 남는다. 앞 케이스의 응답을 물려받으면 호출 수가 틀린다.
  queryClient.clear()
  resetSyncSingleFlightForTests()
  setManualTrackedContentMock.mockReset()
  setManualTrackedContentMock.mockResolvedValue(undefined)
  fetchCharacterListMock.mockReset()
  fetchCharacterListMock.mockResolvedValue([account('acc-1', TRACKED.map(mockCharacter))])
  fetchSchedulerCharacterStateMock.mockReset()
  fetchSchedulerCharacterStateMock.mockImplementation(async (_apiKey: string, ocid: string) =>
    stateFor(ocid),
  )
  fetchCharacterBasicMock.mockResolvedValue({
    name: '캐릭터',
    level: 200,
    imageUrl: 'https://example.invalid/look',
    accessFlag: true,
  })
  getAuthConfigMock.mockResolvedValue({
    login: null,
    mainKeyId: 'account-key',
    apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key-1', loginId: null }],
  })
  mergeSchedulerStateMock.mockImplementation(({ fresh }: { fresh: SchedulerCharacterState }) => ({
    characterState: fresh,
    worldLedgerUpdates: {},
    accountLedgerUpdates: {},
  }))
  getTrackingModeMock.mockResolvedValue('auto')
  setTrackingModeMock.mockResolvedValue(undefined)
  getTrackedCharacterOcidsMock.mockResolvedValue(TRACKED)
  useTrackingModeStore.setState({ mode: 'auto' })
})

describe('auto → manual 전환 시드', () => {
  it('각 캐릭터는 남의 것이 아니라 자기 스케줄로 시드된다', async () => {
    await useTrackingModeStore.getState().setMode('manual')

    for (const ocid of TRACKED) {
      expect(setManualTrackedContentMock).toHaveBeenCalledWith(ocid, [
        { contentKey: REGISTERED_DAILY[ocid], kind: 'daily' },
      ], mockSession)
    }
  })

  it('추적 캐릭터 전원을 한 회차로 훑는다. 캐릭터마다 회차를 내지 않는다', async () => {
    await useTrackingModeStore.getState().setMode('manual')

    expect(fetchCharacterListMock).toHaveBeenCalledTimes(1)
    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(TRACKED.length)
    expect(
      fetchSchedulerCharacterStateMock.mock.calls.map((call) => call[1] as string).sort(),
    ).toEqual([...TRACKED].sort())
  })

  // 캐릭터 목록에서 빠진 추적 캐릭터는 회차 결과에 아예 안 온다. 전에는 시드가 그 자리에서 던져
  // 설정 모달의 스피너가 멈추지 않았다.
  it('캐릭터 목록에서 빠진 추적 캐릭터가 있어도 전환이 끝나고, 나머지는 자기 스케줄로 채운다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-a'), mockCharacter('ocid-b')])])

    await useTrackingModeStore.getState().setMode('manual')

    expect(useTrackingModeStore.getState().mode).toBe('manual')
    expect(setManualTrackedContentMock).toHaveBeenCalledWith('ocid-a', [
      { contentKey: REGISTERED_DAILY['ocid-a'], kind: 'daily' },
    ], mockSession)
    expect(setManualTrackedContentMock).toHaveBeenCalledWith('ocid-b', [
      { contentKey: REGISTERED_DAILY['ocid-b'], kind: 'daily' },
    ], mockSession)
    expect(setManualTrackedContentMock).not.toHaveBeenCalledWith('ocid-c', expect.anything(), mockSession)
  })
})
