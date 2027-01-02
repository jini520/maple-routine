
import { worldKeyOfApiName } from '../../../lib/world/worlds'
import { waitFor } from '../../../../../apps/mobile/src/__tests__/wait-for'
import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import { SCHEDULE_NAME_RESOLVERS } from '../../../lib/scheduler/schedule-name-resolvers'
import type {
  CharacterBasicProfile,
  CharacterPickerEntry,
  MapleAccount,
  MapleCharacter,
  SchedulerCharacterState,
} from '../../../types'
import {
  NexonAuthError,
  NexonBadRequestError,
  NexonMaintenanceError,
  NexonNetworkError,
  NexonNoCharacterError,
  NexonRateLimitError,
  NexonSignInRequiredError,
} from '../../../nexon/errors'

jest.mock('../../../nexon/character', () => ({
  fetchCharacterList: jest.fn(),
  fetchCharacterBasic: jest.fn(),
}))
const { fetchCharacterList: fetchCharacterListMock, fetchCharacterBasic: fetchCharacterBasicMock } = jest.requireMock('../../../nexon/character') as Record<string, jest.Mock>

jest.mock('../../../nexon/schedule', () => ({
  fetchSchedulerCharacterState: jest.fn(),
}))
const { fetchSchedulerCharacterState: fetchSchedulerCharacterStateMock } = jest.requireMock('../../../nexon/schedule') as Record<string, jest.Mock>

jest.mock('../../settlement/store', () => ({ refreshSettlement: jest.fn(), settlingYesterdayOf: jest.fn() }))
const { refreshSettlement: refreshSettlementMock, settlingYesterdayOf: settlingYesterdayMock } = jest.requireMock(
  '../../settlement/store',
) as Record<string, jest.Mock>

jest.mock('../../../storage/api-key', () => ({
  getAuthConfig: jest.fn(),
}))
const { getAuthConfig: getAuthConfigMock } = jest.requireMock('../../../storage/api-key') as Record<string, jest.Mock>

// 캐릭터의 소속 기록. 피커의 stub 단계가 쿼리 캐시에 든 basic 을 이 계정 것만 거르는 데 쓴다. 목록을 받은 자리가 적는
// 쪽(`recordCharacterAccounts`)은 SQLite 라 함께 세운다.
jest.mock('../../../storage/character-accounts', () => ({
  getCharacterAccountSightings: jest.fn(),
  recordCharacterAccounts: jest.fn(),
  getNexonAccountIdsOfOcids: jest.fn(),
}))
const {
  getCharacterAccountSightings: getCharacterAccountSightingsMock,
  recordCharacterAccounts: recordCharacterAccountsMock,
  getNexonAccountIdsOfOcids: getNexonAccountIdsOfOcidsMock,
} = jest.requireMock('../../../storage/character-accounts') as Record<string, jest.Mock>

jest.mock('../../../storage/character-profiles', () => ({
  getCharacterProfiles: jest.fn(),
  saveCharacterProfile: jest.fn(),
  markCharacterUnavailable: jest.fn(),
}))
const { getCharacterProfiles: getCharacterProfilesMock, saveCharacterProfile: saveCharacterProfileMock, markCharacterUnavailable: markCharacterUnavailableMock } = jest.requireMock('../../../storage/character-profiles') as Record<string, jest.Mock>

jest.mock('../../../storage/shared-progress-cache', () => ({
  getWorldSharedProgress: jest.fn(),
  getAccountSharedProgress: jest.fn(),
  setWorldSharedProgressEntry: jest.fn(),
  setAccountSharedProgressEntry: jest.fn(),
}))
const { getWorldSharedProgress: getWorldSharedProgressMock, getAccountSharedProgress: getAccountSharedProgressMock, setWorldSharedProgressEntry: setWorldSharedProgressEntryMock, setAccountSharedProgressEntry: setAccountSharedProgressEntryMock } = jest.requireMock('../../../storage/shared-progress-cache') as Record<string, jest.Mock>

jest.mock('../../../storage/preferences-conversion', () => ({
  splitWorldSharedProgress: jest.fn(),
}))
const { splitWorldSharedProgress: splitWorldSharedProgressMock } = jest.requireMock('../../../storage/preferences-conversion') as Record<string, jest.Mock>

// 모달을 안 거친 리프를 이름·직업으로 잇는 대조. 목록 응답을 받은 자리에서 불리는가만 본다.
jest.mock('../../boss-profit/world-leap-link', () => ({
  linkWorldLeap: jest.fn(),
  linkWorldLeapsByNameAndJob: jest.fn(),
}))
const { linkWorldLeapsByNameAndJob: linkByNameAndJobMock } = jest.requireMock('../../boss-profit/world-leap-link') as Record<string, jest.Mock>

jest.mock('../../../lib/scheduler/scheduler-merge', () => ({
  mergeSchedulerState: jest.fn(),
}))
const { mergeSchedulerState: mergeSchedulerStateMock } = jest.requireMock('../../../lib/scheduler/scheduler-merge') as Record<string, jest.Mock>

// 조회 원장(storage/schedule-probe-ledger)과 추적 목록(storage/character-selection)은
// 실물을 쓰고 그 아래 PreferencesPort만 인메모리로 바꾼다. 원장이 "같은 날짜를 두 번 부르지 않는다"를
// 실제로 지키는지가 이 파일이 검증해야 할 동작이라, 그 모듈까지 목으로 대체하면 검증이 사라진다.

import {
  getCharacterPickerRoster,
  resetSyncSingleFlightForTests,
  syncSchedules,
} from '../schedule-sync'
import { useRefreshProgress } from '../../refresh/progress'
import { setRepresentativeCharacter } from '../../../storage/character-selection'
import {
  useWorldLeapStore,
} from '../../character-manage/world-leap-store'
import type { NexonCredential } from '../../../types/auth'
import type { CachedCharacterBasicEntry } from '../../../storage/character-basic-cache'
import type { CachedSchedulerEntry } from '../../../storage/scheduler-cache'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'

/** 넥슨에 넘기는 자격. 지금은 API 키 한 종류뿐이다. */
const 자격 = (value: string): NexonCredential => ({ type: 'key', value, accountId: 'account-key' })

function mockCharacter(ocid: string, name = `캐릭터-${ocid}`): MapleCharacter {
  return {
    ocid,
    name,
    world: '베라',
    worldKey: 'bera',
    jobClass: '렌',
    level: 200,
  }
}

function account(accountId: string, characters: MapleCharacter[]): MapleAccount {
  return { accountId, characters }
}

function schedulerState(characterName: string): SchedulerCharacterState {
  return {
    asOf: '2026-07-09T00:00+09:00',
    characterName,
    world: '엘리시움',
    worldKey: 'elysium',
    level: 293,
    jobClass: '렌',
    dailyContents: [],
    weeklyContents: [],
    bossContents: [],
    isDailyStale: false,
    isWeeklyStale: false,
    isWeeklyBossStale: false,
    isMonthlyBossStale: false,
  }
}

// jobClass 는 mockCharacter/basic 이 아니라 mockCharacter/list 가 준 값이라 이 픽스처의
// 기본값에는 없다. 캐시에 실리는 경로를 검증하는 자리에서만 명시적으로 넣는다.
function basicProfile(overrides: {
  name: string
  level: number
  imageUrl?: string
  jobClass?: string
}): CharacterBasicProfile {
  return {
    name: overrides.name,
    level: overrides.level,
    imageUrl: overrides.imageUrl ?? `https://open.api.nexon.com/static/maplestory/character/look/${overrides.name}`,
    accessFlag: true,
    ...(overrides.jobClass === undefined ? {} : { jobClass: overrides.jobClass }),
  }
}

const NOW = '2026-07-11T00:00:00.000Z'

// mockCharacter/basic 이 5분 TTL 가드를 통과한다. 이 파일의 캐시 픽스처는 원래
// "캐시가 있다"만 뜻했고 cachedAt 값은 아무도 읽지 않았는데("쓰이기만 하고 읽는 곳이
// 없다"고 적은 그 필드다), 이제 읽히므로 값이 곧 정책이 된다. 아래 케이스들은 **네트워크가 나가는**
// 경로(SWR patch·콜드 스타트 억제·개별 실패)를 검증하므로 만료된 시각으로 심는다. TTL 안에서
// 건너뛰는 경로는 별도 케이스가 본다.
const STALE_CACHED_AT = '2026-07-10T00:00:00.000Z'

/** 쿼리 캐시 `schedule(ocid)` 에 심는다. 폴백과 병합의 직전 상태가 여기서 온다. */
function seedSchedule(ocid: string, entry: CachedSchedulerEntry): void {
  queryClient.setQueryData<CachedSchedulerEntry>(queryKeys.schedule(ocid), entry)
}

/** 쿼리 캐시 `characterBasic(ocid)` 에 심는다. 5분 가드와 피커의 캐시 우선 표시가 여기서 읽는다. */
function seedBasic(ocid: string, entry: CachedCharacterBasicEntry): void {
  queryClient.setQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(ocid), entry)
}

function readBasic(ocid: string): CachedCharacterBasicEntry | undefined {
  return queryClient.getQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(ocid))
}

/** 그 계정에서 본 캐릭터로 적는다. 피커의 stub 단계가 이 기록으로 다른 계정 캐릭터를 거른다. */
function seenIn(accountId: string, ocids: string[]): void {
  getCharacterAccountSightingsMock.mockResolvedValue(
    ocids.map((ocid) => ({ ocid, name: ocid, accountId, firstSeenOn: '2026-07-01', lastSeenOn: '2026-07-10' })),
  )
}

let prefs = installFakePreferences()

beforeEach(async () => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date(NOW))
  // 모듈 수준 플래그라 테스트끼리 샌다.
  // 같은 이유로 진행 중인 회차도 비운다. 끝내지 않은 회차를 남기면 다음 테스트가 거기에
  // 합류해 영영 안 끝난다.
  resetSyncSingleFlightForTests()
  refreshSettlementMock.mockReset().mockResolvedValue(undefined)
  settlingYesterdayMock.mockReset().mockResolvedValue(null)
  useRefreshProgress.getState().resetForTests()
  prefs = installFakePreferences()
  getAuthConfigMock.mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key-1', loginId: null }] })
  queryClient.clear()
  getCharacterAccountSightingsMock.mockResolvedValue([])
  recordCharacterAccountsMock.mockResolvedValue(undefined)
  getNexonAccountIdsOfOcidsMock.mockResolvedValue(new Map())
  saveCharacterProfileMock.mockResolvedValue(undefined)
  markCharacterUnavailableMock.mockReset().mockResolvedValue(undefined)
  getCharacterProfilesMock.mockResolvedValue(new Map())
  useWorldLeapStore.getState().reset()
  getWorldSharedProgressMock.mockResolvedValue({})
  splitWorldSharedProgressMock.mockResolvedValue(undefined)
  getAccountSharedProgressMock.mockResolvedValue({})
  setWorldSharedProgressEntryMock.mockResolvedValue(undefined)
  setAccountSharedProgressEntryMock.mockResolvedValue(undefined)
  linkByNameAndJobMock.mockResolvedValue(undefined)
  // 기본값: 병합 없이 fresh 그대로 통과(ledger 갱신 없음). 병합 알고리즘 자체는
  // lib/scheduler/scheduler-merge 의 자체 단위 테스트가 검증하고, 여기서는 syncOneCharacter가 그 결과를
  // 올바른 곳(캐시·원장)에 정확히 반영하는지만 확인한다.
  mergeSchedulerStateMock.mockImplementation((input: { fresh: SchedulerCharacterState }) => ({
    characterState: input.fresh,
    worldLedgerUpdates: {},
    accountLedgerUpdates: {},
  }))
})

afterEach(() => {
  jest.useRealTimers()
  jest.resetAllMocks()
})

describe('syncSchedules', () => {
  it('ocids가 빈 배열이면 fetchCharacterList를 호출하지 않고 빈 배열을 반환한다', async () => {
    const results = await syncSchedules([])

    expect(results).toEqual([])
    expect(fetchCharacterListMock).not.toHaveBeenCalled()
    expect(fetchSchedulerCharacterStateMock).not.toHaveBeenCalled()
  })

  // 스케줄러 데이터를 갱신하는 자리는 결산 여부도 함께 갱신한다. 값이 바뀌면 today 에 바로 선다.
  it('회차가 돌면 결산도 다시 묻는다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))

    await syncSchedules(['ocid-1'])

    expect(refreshSettlementMock).toHaveBeenCalled()
  })

  it('ocids 가 비어 회차가 없으면 결산도 안 묻는다', async () => {
    await syncSchedules([])

    expect(refreshSettlementMock).not.toHaveBeenCalled()
  })

  it('계정에 캐릭터가 5명 있어도 ocids로 지정한 2명에 대해서만 스케줄 API를 호출한다', async () => {
    const characters = [
      mockCharacter('ocid-1'),
      mockCharacter('ocid-2'),
      mockCharacter('ocid-3'),
      mockCharacter('ocid-4'),
      mockCharacter('ocid-5'),
    ]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock
      .mockResolvedValueOnce(schedulerState('캐릭터2'))
      .mockResolvedValueOnce(schedulerState('캐릭터4'))

    const results = await syncSchedules(['ocid-2', 'ocid-4'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
    expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(1, 자격('key-1'), 'ocid-2', SCHEDULE_NAME_RESOLVERS)
    expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-4', SCHEDULE_NAME_RESOLVERS)
    expect(results.map((r) => r.ocid)).toEqual(['ocid-2', 'ocid-4'])
  })

  it('ocids에 있지만 실제 계정 캐릭터 목록에는 없는 ocid는 조용히 결과에서 빠진다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock.mockResolvedValueOnce(schedulerState('캐릭터1'))

    const results = await syncSchedules(['ocid-1', 'ocid-does-not-exist'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
    expect(results.map((r) => r.ocid)).toEqual(['ocid-1'])
  })

  it('모든 캐릭터가 성공하면 isStale: false 로 채워진 결과를 반환한다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock
      .mockResolvedValueOnce(schedulerState('캐릭터-ocid-1'))
      .mockResolvedValueOnce(schedulerState('캐릭터-ocid-2'))

    const results = await syncSchedules(['ocid-1', 'ocid-2'])

    expect(results).toEqual([
      {
        ocid: 'ocid-1',
        characterName: '캐릭터-ocid-1',
        worldKey: 'bera',
        state: schedulerState('캐릭터-ocid-1'),
        syncedAt: NOW,
        isStale: false,
        error: null,
        reportedBossKeys: [],
      },
      {
        ocid: 'ocid-2',
        characterName: '캐릭터-ocid-2',
        worldKey: 'bera',
        state: schedulerState('캐릭터-ocid-2'),
        syncedAt: NOW,
        isStale: false,
        error: null,
        reportedBossKeys: [],
      },
    ])
  })

  // 스케줄러 · 보스 수입 · today 가 이 이름을 읽는다.
  it('스케줄 응답의 이름이 옛 이름이어도 state 의 이름은 character/list 의 것이다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('옛이름'))

    const [result] = await syncSchedules(['ocid-1'])

    expect(result?.state?.characterName).toBe('캐릭터-ocid-1')
  })

  it('onProgress는 시작 시 (0,total)로 호출되고, 마지막 호출은 (total,total)이다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock
      .mockResolvedValueOnce(schedulerState('캐릭터1'))
      .mockResolvedValueOnce(schedulerState('캐릭터2'))

    const onProgress = jest.fn()
    await syncSchedules(['ocid-1', 'ocid-2'], onProgress)

    expect(onProgress).toHaveBeenCalledTimes(3)
    expect(onProgress).toHaveBeenNthCalledWith(1, 0, 2)
    expect(onProgress).toHaveBeenLastCalledWith(2, 2)
  })

  // 진행률을 **이 함수가 직접 낸다**. 스토어 셋에 인자를 심어 나르지 않는 것은 이 함수가 단일
  // 비행의 주인이라 분모를 이미 손에 들고 있어서다. 그래서 보스 수익 스토어처럼 `onProgress`
  // 자리가 없는 호출부도 바에 잡힌다.
  describe('진행률을 스토어에 낸다', () => {
    async function 캐릭터둘(): Promise<void> {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockResolvedValueOnce(schedulerState('캐릭터2'))
    }

    it('회차가 도는 동안 분모가 선다', async () => {
      await 캐릭터둘()
      // 바깥 회차를 열어 둔다. 안 열면 이 회차가 끝나며 칸이 걷혀 검사할 것이 없다.
      const 끝내기 = useRefreshProgress.getState().beginRound()

      await syncSchedules(['ocid-1', 'ocid-2'])

      expect(useRefreshProgress.getState()).toMatchObject({ done: 2, total: 2 })
      끝내기()
    })

    it('회차가 끝나면 걷힌다', async () => {
      await 캐릭터둘()

      await syncSchedules(['ocid-1', 'ocid-2'])

      expect(useRefreshProgress.getState()).toMatchObject({ done: 0, total: 0 })
    })

    // 분모는 **자격을 지난 캐릭터 수**다. 요청한 ocid 수가 아니다. 계정 목록에 없는 ocid 가
    // 섞이면 둘이 갈리고, 요청 수로 열면 바가 끝까지 안 찬다.
    it('분모는 요청 수가 아니라 실제 대상 수다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      const 끝내기 = useRefreshProgress.getState().beginRound()

      await syncSchedules(['ocid-1', '없는-ocid'])

      expect(useRefreshProgress.getState().total).toBe(1)
      끝내기()
    })

    // 콜백은 회차를 소유한 호출만 받는다. 스토어는 그 제한이 없어 **합류한 호출도 같은 값을 본다**.
    it('합류한 호출도 같은 진행을 본다', async () => {
      await 캐릭터둘()
      const 끝내기 = useRefreshProgress.getState().beginRound()

      const 주인 = syncSchedules(['ocid-1', 'ocid-2'])
      const 합류 = syncSchedules(['ocid-1', 'ocid-2'])
      await Promise.all([주인, 합류])

      expect(useRefreshProgress.getState()).toMatchObject({ done: 2, total: 2 })
      끝내기()
    })
  })

  it('첫 캐릭터(프리플라이트)를 먼저 호출해 응답을 기다린 뒤, 나머지 캐릭터는 병렬로 호출한다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2'), mockCharacter('ocid-3')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

    const resolvers: Array<(state: SchedulerCharacterState) => void> = []
    fetchSchedulerCharacterStateMock.mockImplementation(
      () =>
        new Promise<SchedulerCharacterState>((resolve) => {
          resolvers.push(resolve)
        }),
    )

    const promise = syncSchedules(['ocid-1', 'ocid-2', 'ocid-3'])

    // 프리플라이트: 첫 캐릭터만 먼저 호출되고 응답을 기다린다
    await waitFor(() => expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1))
    expect(resolvers).toHaveLength(1)
    resolvers[0](schedulerState('캐릭터1'))

    // 프리플라이트 성공 후 나머지 두 캐릭터는 서로를 기다리지 않고 동시에 호출된다
    await waitFor(() => expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(3))
    resolvers[2](schedulerState('캐릭터3'))
    resolvers[1](schedulerState('캐릭터2'))

    const results = await promise
    expect(results.map((r) => r.characterName)).toEqual(['캐릭터-ocid-1', '캐릭터-ocid-2', '캐릭터-ocid-3'])
  })

  it('네트워크 에러가 나고 캐시가 있으면 캐시 값으로 폴백하고 isStale: true, error: network를 채운다', async () => {
    const characters = [mockCharacter('ocid-1')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock.mockRejectedValue(new NexonNetworkError('timeout'))
    seedSchedule('ocid-1', {
      state: schedulerState('캐시된-캐릭터1'),
      syncedAt: '2026-07-10T00:00:00.000Z',
    })

    const results = await syncSchedules(['ocid-1'])

    expect(results).toEqual([
      {
        ocid: 'ocid-1',
        characterName: '캐릭터-ocid-1',
        worldKey: 'bera',
        state: schedulerState('캐시된-캐릭터1'),
        syncedAt: '2026-07-10T00:00:00.000Z',
        isStale: true,
        error: { kind: 'network', apiKey: 'key-1' },
      },
    ])
  })

  it('네트워크 에러가 나고 캐시도 없으면 state/syncedAt이 null인 채로 isStale: true를 반환한다', async () => {
    const characters = [mockCharacter('ocid-1')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock.mockRejectedValue(new NexonNetworkError('timeout'))

    const results = await syncSchedules(['ocid-1'])

    expect(results).toEqual([
      {
        ocid: 'ocid-1',
        characterName: '캐릭터-ocid-1',
        worldKey: 'bera',
        state: null,
        syncedAt: null,
        isStale: true,
        error: { kind: 'network', apiKey: 'key-1' },
      },
    ])
  })

  it('한 캐릭터의 네트워크 에러는 다른 캐릭터 조회를 막지 않는다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock
      .mockRejectedValueOnce(new NexonNetworkError('timeout'))
      .mockResolvedValueOnce(schedulerState('캐릭터-ocid-2'))

    const results = await syncSchedules(['ocid-1', 'ocid-2'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
    expect(results[0].error).toEqual({ kind: 'network', apiKey: 'key-1' })
    expect(results[1]).toEqual({
      ocid: 'ocid-2',
      characterName: '캐릭터-ocid-2',
      worldKey: 'bera',
      state: schedulerState('캐릭터-ocid-2'),
      syncedAt: NOW,
      isStale: false,
      error: null,
      reportedBossKeys: [],
    })
  })

  it('프리플라이트(첫 캐릭터)에서 401(NexonAuthError)이 발생하면 이후 캐릭터는 API를 호출하지 않고 캐시 폴백만 한다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2'), mockCharacter('ocid-3')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock.mockRejectedValueOnce(new NexonAuthError('invalid'))

    const results = await syncSchedules(['ocid-1', 'ocid-2', 'ocid-3'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
    for (const result of results) {
      expect(result.error).toEqual({ kind: 'invalidApiKey', apiKey: 'key-1' })
      expect(result.isStale).toBe(true)
    }
  })

  it('프리플라이트(첫 캐릭터)에서 429(NexonRateLimitError)가 발생하면 이후 캐릭터는 API를 호출하지 않고 캐시 폴백만 한다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock.mockRejectedValueOnce(new NexonRateLimitError('rate limited'))

    const results = await syncSchedules(['ocid-1', 'ocid-2'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
    for (const result of results) {
      expect(result.error).toEqual({ kind: 'rateLimited', apiKey: 'key-1' })
      expect(result.isStale).toBe(true)
    }
  })

  it('프리플라이트에서 로그인이 만료되면 이후 캐릭터는 API를 호출하지 않는다', async () => {
    // 자격이 한 벌이라 남은 캐릭터도 똑같이 401 이다. 한 번 안 세우면 N 번 더 실패한다.
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock.mockRejectedValueOnce(new NexonSignInRequiredError('만료'))

    const results = await syncSchedules(['ocid-1', 'ocid-2'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
    for (const result of results) {
      // 지울 키가 없다. 로그인으로 부르다 난 실패다.
      expect(result.error).toEqual({ kind: 'signInRequired' })
      expect(result.isStale).toBe(true)
    }
  })

  it.each([
    ['game', 'gameMaintenance'],
    ['api', 'apiMaintenance'],
  ] as const)('프리플라이트가 %s 점검이면 이후 캐릭터는 부르지 않는다', async (scope, kind) => {
    // 점검은 캐릭터가 아니라 넥슨 전체가 막힌 것이라 남은 캐릭터도 같은 실패를 받는다.
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock.mockRejectedValueOnce(new NexonMaintenanceError('점검', scope))

    const results = await syncSchedules(['ocid-1', 'ocid-2'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
    for (const result of results) {
      expect(result.error?.kind).toBe(kind)
      expect(result.isStale).toBe(true)
    }
  })

  it('프리플라이트 이후 병렬 구간에서 한 캐릭터가 401이어도 나머지 병렬 호출은 막지 않고 개별 결과로 처리한다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2'), mockCharacter('ocid-3')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchSchedulerCharacterStateMock
      .mockResolvedValueOnce(schedulerState('캐릭터1')) // 프리플라이트: ocid-1
      .mockRejectedValueOnce(new NexonAuthError('invalid')) // 병렬: ocid-2
      .mockResolvedValueOnce(schedulerState('캐릭터3')) // 병렬: ocid-3

    const results = await syncSchedules(['ocid-1', 'ocid-2', 'ocid-3'])

    // 병렬 구간의 두 캐릭터 모두 API가 호출된다. 하나의 401이 형제 호출을 막지 않는다
    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(3)
    expect(results[0].isStale).toBe(false)
    expect(results[0].error).toBeNull()
    expect(results[1].error).toEqual({ kind: 'invalidApiKey', apiKey: 'key-1' })
    expect(results[1].isStale).toBe(true)
    expect(results[2].isStale).toBe(false)
    expect(results[2].error).toBeNull()
  })

  describe('단일 비행. 진행 중인 회차가 있으면 함께 기다린다', () => {
    it('진행 중인 회차가 있으면 둘째 호출은 네트워크를 다시 타지 않는다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      let resolveState: (state: SchedulerCharacterState) => void = () => {}
      fetchSchedulerCharacterStateMock.mockImplementation(
        () =>
          new Promise<SchedulerCharacterState>((resolve) => {
            resolveState = resolve
          }),
      )

      const first = syncSchedules(['ocid-1'])
      const second = syncSchedules(['ocid-1'])

      await waitFor(() => expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1))
      resolveState(schedulerState('캐릭터1'))
      await Promise.all([first, second])

      expect(fetchCharacterListMock).toHaveBeenCalledTimes(1)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
    })

    it('합류한 호출은 진행 중인 회차와 같은 결과를 받는다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      let resolveState: (state: SchedulerCharacterState) => void = () => {}
      fetchSchedulerCharacterStateMock.mockImplementation(
        () =>
          new Promise<SchedulerCharacterState>((resolve) => {
            resolveState = resolve
          }),
      )

      const first = syncSchedules(['ocid-1'])
      const second = syncSchedules(['ocid-1'])

      await waitFor(() => expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1))
      resolveState(schedulerState('캐릭터1'))
      const [firstResults, secondResults] = await Promise.all([first, second])

      // 회차 결과를 **요청한 ocid** 로 거르면서 계약이 **같은 객체**에서
      // **같은 내용**으로 내려왔다. 거르기가 호출마다 새 배열을 만든다.
      expect(secondResults).toEqual(firstResults)
    })

    it('요청하지 않은 ocid는 결과에서 빠진다. 덮는 회차에 합류해도 자기 몫만 받는다', async () => {
      fetchCharacterListMock.mockResolvedValue([
        account('acc-1', [mockCharacter('ocid-1'), mockCharacter('ocid-2')]),
      ])
      let resolveState: (state: SchedulerCharacterState) => void = () => {}
      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockImplementationOnce(
          () =>
            new Promise<SchedulerCharacterState>((resolve) => {
              resolveState = resolve
            }),
        )

      const owner = syncSchedules(['ocid-1', 'ocid-2'])
      await waitFor(() => expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2))
      const joiner = syncSchedules(['ocid-2'])

      resolveState(schedulerState('캐릭터2'))
      const [ownerResults, joinerResults] = await Promise.all([owner, joiner])

      expect(ownerResults.map((result) => result.ocid)).toEqual(['ocid-1', 'ocid-2'])
      expect(joinerResults.map((result) => result.ocid)).toEqual(['ocid-2'])
      // 합류했으므로 회차는 하나다. 거르기는 결과만 좁히지 네트워크를 더 내지 않는다.
      expect(fetchCharacterListMock).toHaveBeenCalledTimes(1)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
    })

    it('진행 중인 회차가 요청 ocid를 못 덮으면 합류하지 않고, 그 회차가 정산된 뒤 새 회차를 잇는다', async () => {
      fetchCharacterListMock.mockResolvedValue([
        account('acc-1', [mockCharacter('ocid-1'), mockCharacter('ocid-2')]),
      ])
      let resolveFirst: (state: SchedulerCharacterState) => void = () => {}
      fetchSchedulerCharacterStateMock.mockImplementationOnce(
        () =>
          new Promise<SchedulerCharacterState>((resolve) => {
            resolveFirst = resolve
          }),
      )

      const owner = syncSchedules(['ocid-1'])
      await waitFor(() => expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1))

      // ocid-2는 진행 중인 회차 밖이다. 남의 회차에 붙지 않고 그 회차가 끝나기를 기다린다.
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터2'))
      const outsider = syncSchedules(['ocid-2'])

      resolveFirst(schedulerState('캐릭터1'))
      const [ownerResults, outsiderResults] = await Promise.all([owner, outsider])

      expect(ownerResults.map((result) => result.ocid)).toEqual(['ocid-1'])
      expect(outsiderResults.map((result) => result.ocid)).toEqual(['ocid-2'])
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(1, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-2', SCHEDULE_NAME_RESOLVERS)
    })

    it('앞 회차가 실패해도 못 덮은 요청은 자기 회차를 잇는다', async () => {
      fetchCharacterListMock
        .mockRejectedValueOnce(new NexonNetworkError('timeout'))
        .mockResolvedValue([account('acc-1', [mockCharacter('ocid-2')])])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터2'))

      const owner = syncSchedules(['ocid-1'])
      const outsider = syncSchedules(['ocid-2'])

      await expect(owner).rejects.toThrow()
      expect((await outsider).map((result) => result.ocid)).toEqual(['ocid-2'])
    })

    it('합류한 호출의 onProgress는 불리지 않는다. 진행률은 회차를 소유한 호출이 받는다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      let resolveState: (state: SchedulerCharacterState) => void = () => {}
      fetchSchedulerCharacterStateMock.mockImplementation(
        () =>
          new Promise<SchedulerCharacterState>((resolve) => {
            resolveState = resolve
          }),
      )

      const ownerProgress = jest.fn()
      const joinerProgress = jest.fn()
      const first = syncSchedules(['ocid-1'], ownerProgress)
      const second = syncSchedules(['ocid-1'], joinerProgress)

      await waitFor(() => expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1))
      resolveState(schedulerState('캐릭터1'))
      await Promise.all([first, second])

      expect(ownerProgress).toHaveBeenCalled()
      expect(joinerProgress).not.toHaveBeenCalled()
    })

    it('회차가 끝난 뒤의 호출은 새 회차라 네트워크를 다시 탄다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))

      await syncSchedules(['ocid-1'])
      await syncSchedules(['ocid-1'])

      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
    })

    it('실패도 합류한 호출과 함께 받고, 실패한 회차는 캐시되지 않아 다음 호출이 다시 시도한다', async () => {
      fetchCharacterListMock.mockRejectedValueOnce(new NexonNetworkError('timeout'))

      const first = syncSchedules(['ocid-1'])
      const second = syncSchedules(['ocid-1'])
      const settled = Promise.allSettled([first, second])

      expect((await settled).map((outcome) => outcome.status)).toEqual(['rejected', 'rejected'])
      expect(fetchCharacterListMock).toHaveBeenCalledTimes(1)

      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))

      const results = await syncSchedules(['ocid-1'])

      expect(fetchCharacterListMock).toHaveBeenCalledTimes(2)
      expect(results.map((result) => result.ocid)).toEqual(['ocid-1'])
    })

    it('회귀 가드. 단독 호출의 호출 수·순서·인자·결과는 종전과 같다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockResolvedValueOnce(schedulerState('캐릭터2'))

      const onProgress = jest.fn()
      const results = await syncSchedules(['ocid-1', 'ocid-2'], onProgress)

      expect(fetchCharacterListMock).toHaveBeenCalledTimes(1)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(1, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-2', SCHEDULE_NAME_RESOLVERS)
      expect(onProgress).toHaveBeenNthCalledWith(1, 0, 2)
      expect(onProgress).toHaveBeenLastCalledWith(2, 2)
      expect(results.map((result) => result.ocid)).toEqual(['ocid-1', 'ocid-2'])
    })
  })

  describe(': 캐릭터/월드/계정 병합', () => {
    it('이전 캐시·월드/계정 원장을 읽어 mergeSchedulerState에 넘긴다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      const fresh = schedulerState('캐릭터1')
      fetchSchedulerCharacterStateMock.mockResolvedValue(fresh)
      const cachedPrevious = { state: schedulerState('이전-캐릭터1'), syncedAt: '2026-07-10T00:00:00.000Z' }
      seedSchedule('ocid-1', cachedPrevious)
      getWorldSharedProgressMock.mockResolvedValue({ monster_park: { active: true } })
      getAccountSharedProgressMock.mockResolvedValue({ epic_dungeon_nightmare_paradise: { active: true } })

      await syncSchedules(['ocid-1'])

      expect(getWorldSharedProgressMock).toHaveBeenCalledWith('acc-1', 'elysium')
      expect(getAccountSharedProgressMock).toHaveBeenCalledWith('acc-1')
      expect(mergeSchedulerStateMock).toHaveBeenCalledWith({
        previous: cachedPrevious.state,
        fresh,
        worldLedger: { monster_park: { active: true } },
        accountLedger: { epic_dungeon_nightmare_paradise: { active: true } },
        now: expect.any(Date),
      })
    })

    it('previous 캐시가 없으면 previous: null로 mergeSchedulerState를 호출한다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))

      await syncSchedules(['ocid-1'])

      expect(mergeSchedulerStateMock).toHaveBeenCalledWith(expect.objectContaining({ previous: null }))
    })

    it('mergeSchedulerState 결과(characterState)를 결과의 state 로 반환한다', async () => {
      const characters = [mockCharacter('ocid-1', '병합된-캐릭터1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      const mergedState = schedulerState('병합된-캐릭터1')
      mergeSchedulerStateMock.mockReturnValue({
        characterState: mergedState,
        worldLedgerUpdates: {},
        accountLedgerUpdates: {},
      })

      const results = await syncSchedules(['ocid-1'])

      expect(results[0].state).toEqual(mergedState)
    })

    it('worldLedgerUpdates/accountLedgerUpdates에 담긴 변경분을 각 원장에 저장한다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      const fresh = schedulerState('캐릭터1')
      fetchSchedulerCharacterStateMock.mockResolvedValue(fresh)
      const worldEntry = { active: true, kind: 'contents' as const, nowCount: 7, maxCount: 14, questState: null, lastUpdatedBucket: '2026-07-11' }
      const accountEntry = { active: true, kind: 'contents' as const, nowCount: 1, maxCount: 0, questState: null, lastUpdatedBucket: '2026-07-09' }
      mergeSchedulerStateMock.mockReturnValue({
        characterState: fresh,
        worldLedgerUpdates: { monster_park: worldEntry },
        accountLedgerUpdates: { epic_dungeon_nightmare_paradise: accountEntry },
      })

      await syncSchedules(['ocid-1'])

      expect(setWorldSharedProgressEntryMock).toHaveBeenCalledWith('acc-1', 'elysium', 'monster_park', worldEntry)
      expect(setAccountSharedProgressEntryMock).toHaveBeenCalledWith('acc-1', 'epic_dungeon_nightmare_paradise', accountEntry)
    })

    // 월드 key 가 없으면 월드를 모르는 것과 같다. 이름으로 원장 키를 만들지 않는다.
    it('월드 key 가 없으면 월드 원장을 읽지도 쓰지도 않는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      const fresh = { ...schedulerState('캐릭터1'), worldKey: null }
      fetchSchedulerCharacterStateMock.mockResolvedValue(fresh)
      const worldEntry = { active: true, kind: 'contents' as const, nowCount: 7, maxCount: 14, questState: null, lastUpdatedBucket: '2026-07-11' }
      mergeSchedulerStateMock.mockReturnValue({
        characterState: fresh,
        worldLedgerUpdates: { monster_park: worldEntry },
        accountLedgerUpdates: {},
      })

      await syncSchedules(['ocid-1'])

      expect(getWorldSharedProgressMock).not.toHaveBeenCalled()
      expect(setWorldSharedProgressEntryMock).not.toHaveBeenCalled()
      expect(mergeSchedulerStateMock).toHaveBeenCalledWith(expect.objectContaining({ worldLedger: {} }))
    })

    it('ledger 변경분이 없으면 원장 쓰기를 호출하지 않는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))

      await syncSchedules(['ocid-1'])

      expect(setWorldSharedProgressEntryMock).not.toHaveBeenCalled()
      expect(setAccountSharedProgressEntryMock).not.toHaveBeenCalled()
    })
  })

  describe(': 최초 동기화·캐시 유실 대비 -13일 이내 선채움 (조회는 병렬 · 병합은 날짜 순)', () => {
    function bossContent(cycle: 'weekly' | 'monthly') {
      return { bossKey: 'zakum', apiName: '자쿰', difficulty: 'chaos' as const, cycle, isRegistered: true, isComplete: false, ownComplete: false }
    }

    // NOW = 2026-07-11T00:00:00.000Z = KST 2026-07-11T09:00:00(불안정 구간 아님)
    // → getBackfillDateKeys는 '2026-07-10'(-1일)부터 시작한다.
    //
    // 원장 필터를 통과한 날짜는 **전부** 나간다. 그래서 **-1일에서 멈춘다** 같은
    // 테스트도 조회는 14회(오늘 1 + 과거 13)이고, 멈추는 것은 **병합**이다. 앞 날짜에서 병합이
    // 끝나도 뒤 날짜 응답은 이미 와 있으므로, 그 응답을 받을 tail 기본값이 없으면 undefined 가
    // 흘러든다. 그래서 아래 테스트들이 마지막에 `mockResolvedValue` 로 기본값을 깐다.
    const STALE_DAY = { ...schedulerState('그 밖의 과거'), isWeeklyBossStale: true, bossContents: [] }

    it('13일을 한꺼번에 태운다. 앞 날짜 응답을 기다리지 않는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      mergeSchedulerStateMock.mockReturnValue({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      const pending: Array<(value: SchedulerCharacterState) => void> = []
      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockImplementation(() => new Promise<SchedulerCharacterState>((resolve) => pending.push(resolve)))

      const promise = syncSchedules(['ocid-1'])
      for (let i = 0; i < 40; i += 1) await Promise.resolve()

      // 열셋이 한꺼번에 나간다. 직렬이면 오늘 조회 뒤 -1일 하나만 나가 있어 1 이 된다.
      expect(pending).toHaveLength(13)

      pending.forEach((resolve) => {
        resolve(STALE_DAY)
      })
      await promise
    })

    // 넥슨 AI 에이전트 가이드는 00009 를 되풀이해 부르지 말라고 한다. 건너뛴 어제는 원장에 안 남아 다음 회차가 채운다.
    it('서버가 결산 중이라고 하면 선채움이 어제를 묻지 않는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      mergeSchedulerStateMock.mockReturnValue({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
      fetchSchedulerCharacterStateMock.mockResolvedValueOnce(schedulerState('캐릭터1')).mockResolvedValue(STALE_DAY)
      settlingYesterdayMock.mockResolvedValue('2026-07-10')

      await syncSchedules(['ocid-1'])

      const dated = fetchSchedulerCharacterStateMock.mock.calls.map(([, , , dateKey]) => dateKey).filter(Boolean)
      expect(dated).toHaveLength(12)
      expect(dated).not.toContain('2026-07-10')
    })

    it('병합이 일찍 멈춰도 이미 받은 날짜는 전부 원장에 기록한다 (이슈 #87 재발 방지)', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      const day1Response = { ...schedulerState('-1일'), isWeeklyBossStale: false, bossContents: [bossContent('weekly')] }

      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockResolvedValueOnce(day1Response)
        .mockResolvedValue(STALE_DAY)
      mergeSchedulerStateMock.mockReturnValue({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      await syncSchedules(['ocid-1'])
      // -1일에서 resolved라 병합은 2회에 멈췄다.
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(2)

      // 그래도 13일이 전부 원장에 남았으므로 다음 동기화는 같은 13일을 다시 훑지 않는다.
      const { getScheduleProbeLedger } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
      const ledger = await getScheduleProbeLedger('ocid-1', new Date(NOW))
      expect(Object.keys(ledger.dates)).toHaveLength(13)

      fetchSchedulerCharacterStateMock.mockClear()
      await syncSchedules(['ocid-1'])
      // 오늘 1회 + -1일 1회. -1일만 다시 부르는 것은 그 날짜에 주간 보스 섹션이 **있었기** 때문이고
      // (원장은 값이 아니라 유무만 기억한다), 나머지 12일은 원장이 걸러 낸다. 기록하지 않았다면
      // 여기서 13일이 통째로 다시 나갔을 자리다.
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
    })

    it('당일 응답에서 4개 섹션 모두 stale이 아니면 추가 조회를 하지 않는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))

      await syncSchedules(['ocid-1'])

      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(1)
    })

    it('주간 보스가 stale이면 -1일부터 조회하고, 그 날짜 응답이 그 섹션에 대해 stale이 아니면 거기서 멈춘다', async () => {
      const characters = [mockCharacter('ocid-1', '병합결과')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      const day1Response = { ...schedulerState('-1일 응답'), isWeeklyBossStale: false, bossContents: [bossContent('weekly')] }
      const finalState = { ...schedulerState('병합결과'), isWeeklyBossStale: true, bossContents: [bossContent('weekly')] }

      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockResolvedValueOnce(day1Response)
        .mockResolvedValue(STALE_DAY)
      mergeSchedulerStateMock
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
        .mockReturnValueOnce({ characterState: finalState, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      const results = await syncSchedules(['ocid-1'])

      // 조회는 13일이 다 나가고, **멈추는 것은 병합이다**.
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(14)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(1, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-10')

      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(2)
      expect(mergeSchedulerStateMock).toHaveBeenNthCalledWith(2, {
        previous: day1Response,
        fresh: { ...stage1State, isDailyStale: true, isWeeklyStale: true, isWeeklyBossStale: true, isMonthlyBossStale: true },
        worldLedger: {},
        accountLedger: {},
        now: expect.any(Date),
      })

      expect(results[0].state).toEqual(finalState)
    })

    it('-1일도 그 섹션이 stale이면 -2일로 계속 넘어간다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      const day1Response = { ...schedulerState('-1일'), isWeeklyBossStale: true, bossContents: [] }
      const day2Response = { ...schedulerState('-2일'), isWeeklyBossStale: false, bossContents: [bossContent('weekly')] }

      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockResolvedValueOnce(day1Response)
        .mockResolvedValueOnce(day2Response)
        .mockResolvedValue(STALE_DAY)
      mergeSchedulerStateMock
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      await syncSchedules(['ocid-1'])

      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(14)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-10')
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(3, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-09')
      // -1일이 아직 stale이라 -2일까지 접고 거기서 멈춘다. 병합 순서는 그대로다.
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(3)
    })

    it('13일을 다 써도 못 찾으면 조회를 멈추고 그동안 누적된 결과를 그대로 쓴다', async () => {
      const characters = [mockCharacter('ocid-1', '캐릭터1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      const alwaysStaleDay = { ...schedulerState('과거'), isWeeklyBossStale: true, bossContents: [] }

      fetchSchedulerCharacterStateMock.mockResolvedValueOnce(schedulerState('캐릭터1')).mockResolvedValue(alwaysStaleDay)
      mergeSchedulerStateMock.mockReturnValue({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      const results = await syncSchedules(['ocid-1'])

      // 오늘 조회 1회 + 과거 조회 13회(-1일~-13일) = 14회
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(14)
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(14)
      expect(results[0].state).toEqual(stage1State)
    })

    // 위 14회가 매 동기화마다 영구 반복되던 자리다. 과거 날짜도 0건이라 resolved 가 영원히
    // 참이 되지 않고 상태가 변하지 않기 때문이다.
    describe('조회 원장. 같은 날짜를 두 번 조회하지 않는다', () => {
      it('두 번째 동기화는 오늘 응답 1회로 끝난다. 해결하지 못한 13일을 다시 훑지 않는다', async () => {
        const characters = [mockCharacter('ocid-1', '캐릭터1')]
        fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

        const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
        const alwaysStaleDay = { ...schedulerState('과거'), isWeeklyBossStale: true, bossContents: [] }

        fetchSchedulerCharacterStateMock
          .mockResolvedValueOnce(schedulerState('캐릭터1'))
          .mockResolvedValue(alwaysStaleDay)
        mergeSchedulerStateMock.mockReturnValue({
          characterState: stage1State,
          worldLedgerUpdates: {},
          accountLedgerUpdates: {},
        })

        await syncSchedules(['ocid-1'])
        expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(14)

        fetchSchedulerCharacterStateMock.mockClear()
        await syncSchedules(['ocid-1'])

        expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
        expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS)
      })

      it('그 날짜에 그 섹션이 있었다면 다시 부른다. 원장은 값이 아니라 유무만 기억한다', async () => {
        const { recordScheduleProbe } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
        await recordScheduleProbe('ocid-1', '2026-07-10', {
          kind: 'observed',
          hasCompletion: true,
          sections: { daily: true, weekly: true, weeklyBoss: true, monthlyBoss: true },
        })

        const characters = [mockCharacter('ocid-1', '캐릭터1')]
        fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

        const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
        const day1Response = {
          ...schedulerState('-1일 응답'),
          isWeeklyBossStale: false,
          bossContents: [bossContent('weekly')],
        }
        fetchSchedulerCharacterStateMock
          .mockResolvedValueOnce(schedulerState('캐릭터1'))
          .mockResolvedValueOnce(day1Response)
          .mockResolvedValue(STALE_DAY)
        mergeSchedulerStateMock.mockReturnValue({
          characterState: stage1State,
          worldLedgerUpdates: {},
          accountLedgerUpdates: {},
        })

        await syncSchedules(['ocid-1'])

        expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-10')
      })

      it('조회 불가(OPENAPI00003)로 확정된 캐릭터는 백필 루프에 아예 들어가지 않는다', async () => {
        const { markScheduleProbeUnavailable } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
        await markScheduleProbeUnavailable('ocid-1')

        const characters = [mockCharacter('ocid-1', '캐릭터1')]
        fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

        const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
        fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
        mergeSchedulerStateMock.mockReturnValue({
          characterState: stage1State,
          worldLedgerUpdates: {},
          accountLedgerUpdates: {},
        })

        await syncSchedules(['ocid-1'])

        expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
      })

      it('네트워크 실패는 기록하지 않는다. 다음 동기화에서 그 날짜를 다시 시도한다', async () => {
        const characters = [mockCharacter('ocid-1', '캐릭터1')]
        fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

        const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
        const day1Response = {
          ...schedulerState('-1일'),
          isWeeklyBossStale: false,
          bossContents: [bossContent('weekly')],
        }
        mergeSchedulerStateMock.mockReturnValue({
          characterState: stage1State,
          worldLedgerUpdates: {},
          accountLedgerUpdates: {},
        })

        // 1차: -1일이 네트워크 실패, 나머지 12일은 해결 못 함
        fetchSchedulerCharacterStateMock
          .mockResolvedValueOnce(schedulerState('캐릭터1'))
          .mockRejectedValueOnce(new NexonNetworkError('offline'))
          .mockResolvedValue({ ...schedulerState('과거'), isWeeklyBossStale: true, bossContents: [] })
        await syncSchedules(['ocid-1'])

        // 2차: 기록되지 않은 -1일만 다시 시도한다
        fetchSchedulerCharacterStateMock.mockReset()
        fetchSchedulerCharacterStateMock
          .mockResolvedValueOnce(schedulerState('캐릭터1'))
          .mockResolvedValueOnce(day1Response)
        await syncSchedules(['ocid-1'])

        expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
        expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-10')
      })
    })

    it('과거 날짜 조회가 실패해도(네트워크 등) 그 날짜만 건너뛰고 다음 날짜로 계속한다', async () => {
      const characters = [mockCharacter('ocid-1', '병합결과')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      const day2Response = { ...schedulerState('-2일'), isWeeklyBossStale: false, bossContents: [bossContent('weekly')] }
      const finalState = { ...schedulerState('병합결과'), isWeeklyBossStale: true, bossContents: [bossContent('weekly')] }

      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockRejectedValueOnce(new NexonNetworkError('-1일 조회 실패'))
        .mockResolvedValueOnce(day2Response)
        .mockResolvedValue(STALE_DAY)
      mergeSchedulerStateMock
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
        .mockReturnValueOnce({ characterState: finalState, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      const results = await syncSchedules(['ocid-1'])

      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(14)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(3, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-09')
      // -1일 조회는 실패해서 merge가 안 불리고, 그다음 성공한 -2일만 merge된다(1단계 + -2일 = 2회)
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(2)
      expect(results[0].state).toEqual(finalState)
      expect(results[0].isStale).toBe(false)
    })

    it('1·N단계 world/account 원장 변경분을 모두 합쳐 저장하고, 다음 단계는 이전 변경분이 반영된 원장을 받는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      const fresh = schedulerState('캐릭터1')
      const day1Response = { ...schedulerState('-1일'), isWeeklyBossStale: false, bossContents: [bossContent('weekly')] }
      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(fresh)
        .mockResolvedValueOnce(day1Response)
        .mockResolvedValue(STALE_DAY)

      const stage1State = { ...schedulerState('캐릭터1'), isWeeklyBossStale: true, bossContents: [] }
      const finalState = { ...schedulerState('병합결과'), isWeeklyBossStale: true, bossContents: [bossContent('weekly')] }
      const worldEntry = { active: true, kind: 'contents' as const, nowCount: 7, maxCount: 14, questState: null, lastUpdatedBucket: '2026-07-11' }
      const accountEntry = { active: true, kind: 'contents' as const, nowCount: 1, maxCount: 0, questState: null, lastUpdatedBucket: '2026-07-09' }

      mergeSchedulerStateMock
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: { monster_park: worldEntry }, accountLedgerUpdates: {} })
        .mockReturnValueOnce({
          characterState: finalState,
          worldLedgerUpdates: {},
          accountLedgerUpdates: { epic_dungeon_nightmare_paradise: accountEntry },
        })

      await syncSchedules(['ocid-1'])

      expect(mergeSchedulerStateMock).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ worldLedger: { monster_park: worldEntry }, accountLedger: {} }),
      )
      expect(setWorldSharedProgressEntryMock).toHaveBeenCalledWith('acc-1', 'elysium', 'monster_park', worldEntry)
      expect(setAccountSharedProgressEntryMock).toHaveBeenCalledWith('acc-1', 'epic_dungeon_nightmare_paradise', accountEntry)
    })

    // 추가 정정: 콜드 스타트에서 당일 daily가 완전히 비지 않고 월드공유
    // 항목(몬스터파크)만 남으면 isDailyStale이 false라 백필이 안 걸리던 사각지대. 병합 결과에
    // mockCharacter 범위 항목이 하나도 없으면(=몬스터파크뿐) stale로 보고 과거 조회를 발동한다.
    const monsterParkOnly = {
      contentKey: 'monster_park',
      apiName: '몬스터파크',
      kind: 'contents' as const,
      isRegistered: true,
      nowCount: 0,
      maxCount: 14,
      questState: null,
    }
    const dailyQuest = {
      contentKey: 'daily_quest_cernium',
      apiName: '[일일 퀘스트] 세르니움 조사',
      kind: 'quest' as const,
      isRegistered: true,
      nowCount: 0,
      maxCount: 0,
      questState: 2 as const,
    }
    // 아래 두 테스트의 tail 기본값. 병합이 앞 날짜에서 멈춘 뒤에도 도착하는 날짜들이 받는 응답이다.
    // 여전히 **월드공유만** 이라 이것이 병합까지 갔더라도 해결로 읽히지 않는다.
    const PARTIAL_DAILY_DAY = {
      ...schedulerState('그 밖의 과거'),
      dailyContents: [monsterParkOnly],
      isDailyStale: false,
    }

    it('당일 daily에 월드공유 항목(몬스터파크)만 남고 mockCharacter 일일이 빠졌으면 isDailyStale이 false여도 백필한다', async () => {
      const characters = [mockCharacter('ocid-1', '병합결과')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), dailyContents: [monsterParkOnly], isDailyStale: false }
      const day1Response = { ...schedulerState('-1일 응답'), dailyContents: [dailyQuest], isDailyStale: false }
      const finalState = { ...schedulerState('병합결과'), dailyContents: [monsterParkOnly, dailyQuest], isDailyStale: false }

      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockResolvedValueOnce(day1Response)
        .mockResolvedValue(PARTIAL_DAILY_DAY)
      mergeSchedulerStateMock
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
        .mockReturnValueOnce({ characterState: finalState, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      const results = await syncSchedules(['ocid-1'])

      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(14)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(2, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-10')
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(2)
      expect(results[0].state).toEqual(finalState)
    })

    it('과거 조회 응답도 월드공유만 있으면(-1일도 여전히 부분 누락) 다음 날짜로 계속 넘어간다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = { ...schedulerState('캐릭터1'), dailyContents: [monsterParkOnly], isDailyStale: false }
      const day1Response = { ...schedulerState('-1일'), dailyContents: [monsterParkOnly], isDailyStale: false }
      const day2Response = { ...schedulerState('-2일'), dailyContents: [dailyQuest], isDailyStale: false }

      fetchSchedulerCharacterStateMock
        .mockResolvedValueOnce(schedulerState('캐릭터1'))
        .mockResolvedValueOnce(day1Response)
        .mockResolvedValueOnce(day2Response)
        .mockResolvedValue(PARTIAL_DAILY_DAY)
      mergeSchedulerStateMock
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })
        .mockReturnValueOnce({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      await syncSchedules(['ocid-1'])

      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(14)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenNthCalledWith(3, 자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS, '2026-07-09')
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(3)
    })

    it('병합 결과 daily에 mockCharacter 항목이 있으면(몬스터파크+일일퀘스트) 백필하지 않는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])

      const stage1State = {
        ...schedulerState('캐릭터1'),
        dailyContents: [monsterParkOnly, dailyQuest],
        isDailyStale: false,
      }
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      mergeSchedulerStateMock.mockReturnValue({ characterState: stage1State, worldLedgerUpdates: {}, accountLedgerUpdates: {} })

      await syncSchedules(['ocid-1'])

      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
      expect(mergeSchedulerStateMock).toHaveBeenCalledTimes(1)
    })
  })

  // 갱신 경로가 피커 하나뿐이면 레벨·외형이 피커를 마지막으로 연 시점에 굳는다. 동기화가
  // 실제로 도는 회차에 편승시켜 그 스냅샷을 푼다.
  describe('mockCharacter/basic 편승 갱신', () => {
    it('추적 캐릭터 N명을 동기화하면 mockCharacter/basic을 N회 호출하고 cachedAt 과 함께 쿼리 캐시에 든다', async () => {
      const characters = [mockCharacter('ocid-1', '갱신-ocid-1'), mockCharacter('ocid-2', '갱신-ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        basicProfile({ name: `갱신-${ocid}`, level: 293 }),
      )

      await syncSchedules(['ocid-1', 'ocid-2'])

      // 프리플라이트로 이미 동기화한 첫 캐릭터도 갱신 대상이다.
      expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(2)
      expect(fetchCharacterBasicMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-1', worldKeyOfApiName)
      expect(fetchCharacterBasicMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-2', worldKeyOfApiName)
      // mockCharacter/list 가 준 jobClass 가 엔트리에 함께 실린다. basic 응답에는 없다.
      expect(readBasic('ocid-1')).toEqual({
        profile: basicProfile({ name: '갱신-ocid-1', level: 293, jobClass: '렌' }),
        cachedAt: NOW,
      })
      expect(readBasic('ocid-2')).toEqual({
        profile: basicProfile({ name: '갱신-ocid-2', level: 293, jobClass: '렌' }),
        cachedAt: NOW,
      })
    })

    it('mockCharacter/basic이 실패해도 스케줄 조회가 성공했으면 그 캐릭터는 isStale: false다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      fetchCharacterBasicMock.mockRejectedValue(new NexonNetworkError('basic 조회 실패'))

      const results = await syncSchedules(['ocid-1'])

      expect(results[0].isStale).toBe(false)
      expect(results[0].error).toBeNull()
    })

    // 점검 중에는 `character/list` 만 답한다. 받은 적이 없는 새 기기도 이름과 레벨은 보인다.
    it('mockCharacter/basic 이 실패했고 받아 둔 값이 없으면 character/list 의 값으로 채운다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1', '목록이름')])])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      fetchCharacterBasicMock.mockRejectedValue(new NexonMaintenanceError('점검', 'game'))

      await syncSchedules(['ocid-1'])

      expect(readBasic('ocid-1')?.profile).toEqual({
        name: '목록이름',
        level: 200,
        imageUrl: null,
        accessFlag: false,
        world: '베라',
        worldKey: 'bera',
        jobClass: '렌',
      })
      expect(saveCharacterProfileMock).not.toHaveBeenCalled()
    })

    it('조회 불가로 실패한 캐릭터는 채우지 않는다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      fetchCharacterBasicMock.mockRejectedValue(new NexonBadRequestError('x', 'OPENAPI00003'))

      await syncSchedules(['ocid-1'])

      expect(readBasic('ocid-1')).toBeUndefined()
    })

    it('한 캐릭터의 mockCharacter/basic 실패가 다른 캐릭터의 갱신을 막지 않는다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2', '갱신-ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 'ocid-1') {
          throw new NexonNetworkError('basic 조회 실패')
        }
        return basicProfile({ name: `갱신-${ocid}`, level: 293 })
      })

      await syncSchedules(['ocid-1', 'ocid-2'])

      expect(readBasic('ocid-1')?.cachedAt).toBe('1970-01-01T00:00:00.000Z')
      expect(readBasic('ocid-2')).toEqual({
        profile: basicProfile({ name: '갱신-ocid-2', level: 293, jobClass: '렌' }),
        cachedAt: NOW,
      })
    })

    it('프리플라이트가 401이면 mockCharacter/basic을 한 번도 부르지 않는다 (순서 보존)', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2'), mockCharacter('ocid-3')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockRejectedValueOnce(new NexonAuthError('invalid'))

      await syncSchedules(['ocid-1', 'ocid-2', 'ocid-3'])

      expect(fetchCharacterBasicMock).not.toHaveBeenCalled()
    })

    it('프리플라이트가 429면 mockCharacter/basic을 한 번도 부르지 않는다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockRejectedValueOnce(new NexonRateLimitError('rate limited'))

      await syncSchedules(['ocid-1', 'ocid-2'])

      expect(fetchCharacterBasicMock).not.toHaveBeenCalled()
    })

    // 이 편승 갱신도 공유 TTL 가드를 통과한다.~4 의 호출 조건은
    // 그대로 서고(동기화 자체는 돈다) basic 만 5분 가드에 걸려 건너뛴다.
    it('5분 TTL 안에 캐시된 캐릭터는 편승 갱신에서 mockCharacter/basic 을 부르지 않는다', async () => {
      // 대표(`ocid-1`)는 가드를 건너뛰므로, 가드가 서는 것을 보려면 대표가 **아닌** 캐릭터를 봐야 한다.
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2', '방금받음')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
      const fresh = { profile: basicProfile({ name: '방금받음', level: 293 }), cachedAt: NOW }
      seedBasic('ocid-1', fresh)
      seedBasic('ocid-2', fresh)

      const results = await syncSchedules(['ocid-1', 'ocid-2'])

      expect(fetchCharacterBasicMock).not.toHaveBeenCalledWith(자격('key-1'), 'ocid-2', worldKeyOfApiName)
      expect(readBasic('ocid-2')).toEqual(fresh)
      // 스케줄 동기화 자체는 그대로 돈다. 건너뛴 것은 basic 하나뿐이다.
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-2', SCHEDULE_NAME_RESOLVERS)
      expect(results[1].isStale).toBe(false)
    })

    // today 의 대표 위젯이 EXP 를 그리는 캐릭터다. 이 하나만 가드를 건너뛴다. 5분 안이면 새로고침을
    // 눌러도 그 숫자가 안 움직이던 것을 여기서 푼다.
    describe('대표 캐릭터 하나는 TTL 안이어도 다시 받는다', () => {
      const 방금받음 = { profile: basicProfile({ name: '방금받음', level: 293 }), cachedAt: NOW }

      beforeEach(() => {
        seedBasic('ocid-1', 방금받음)
        seedBasic('ocid-2', 방금받음)
      })

      it('저장된 대표만 부르고 나머지는 가드에 걸린다', async () => {
        await setRepresentativeCharacter('ocid-2')
        fetchCharacterListMock.mockResolvedValue([
          account('acc-1', [mockCharacter('ocid-1'), mockCharacter('ocid-2', '방금받음')]),
        ])
        fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
        fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '갱신됨', level: 294 }))

        await syncSchedules(['ocid-1', 'ocid-2'])

        expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
        expect(fetchCharacterBasicMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-2', worldKeyOfApiName)
      })

      // 대표 미지정은 today 에서 목록의 첫 번째가 그 자리에 선다(`resolveDisplayRepresentative`).
      // 화면이 그리는 캐릭터와 다시 받는 캐릭터가 갈리면 안 된다.
      it('대표를 안 골랐으면 목록의 첫 번째를 부른다', async () => {
        fetchCharacterListMock.mockResolvedValue([
          account('acc-1', [mockCharacter('ocid-1'), mockCharacter('ocid-2', '방금받음')]),
        ])
        fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
        fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '갱신됨', level: 294 }))

        await syncSchedules(['ocid-1', 'ocid-2'])

        expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
        expect(fetchCharacterBasicMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-1', worldKeyOfApiName)
      })

      // 강제는 예외지 특권이 아니다. best-effort 계약은 그대로라 실패해도 스케줄 결과를 안 흔든다.
      it('대표의 basic 이 실패해도 그 캐릭터는 isStale: false 다', async () => {
        fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
        fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
        fetchCharacterBasicMock.mockRejectedValue(new NexonNetworkError('basic 조회 실패'))

        const results = await syncSchedules(['ocid-1'])

        expect(results[0].isStale).toBe(false)
        expect(readBasic('ocid-1')).toEqual(방금받음)
      })
    })
  })

  // 추적 목록이 메이플 ID 경계를 넘는다. 선택 계정의 캐릭터만 받아 ocids 로 거르면 다른 계정
  // 캐릭터가 그 필터에서 조용히 빠지고(스케줄이 영원히 안 돈다), 계정 공유 원장도 지금 고른
  // 계정 키로 읽고 써서 에픽 던전 완료가 계정을 넘어 번진다.
  describe('다계정. 계정을 캐릭터마다 해석한다', () => {
    function twoAccounts(): MapleAccount[] {
      return [account('acc-1', [mockCharacter('ocid-1')]), account('acc-2', [mockCharacter('ocid-2')])]
    }

    it('두 계정에 나뉜 ocid 를 섞어 추적하면 둘 다 동기화된다', async () => {
      fetchCharacterListMock.mockResolvedValue(twoAccounts())
      fetchSchedulerCharacterStateMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        schedulerState(`캐릭터-${ocid}`),
      )

      const results = await syncSchedules(['ocid-1', 'ocid-2'])

      expect(results.map((result) => result.ocid)).toEqual(['ocid-1', 'ocid-2'])
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-1', SCHEDULE_NAME_RESOLVERS)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledWith(자격('key-1'), 'ocid-2', SCHEDULE_NAME_RESOLVERS)
      expect(results.every((result) => result.isStale === false)).toBe(true)
    })

    it('계정 공유 원장을 각 캐릭터의 자기 계정 키로 읽는다', async () => {
      fetchCharacterListMock.mockResolvedValue(twoAccounts())
      fetchSchedulerCharacterStateMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        schedulerState(`캐릭터-${ocid}`),
      )

      await syncSchedules(['ocid-1', 'ocid-2'])

      expect(getAccountSharedProgressMock).toHaveBeenCalledWith('acc-1')
      expect(getAccountSharedProgressMock).toHaveBeenCalledWith('acc-2')
    })

    it('계정 공유 원장을 각 캐릭터의 자기 계정 키로 쓴다. 완료가 계정을 넘어 번지지 않는다', async () => {
      fetchCharacterListMock.mockResolvedValue(twoAccounts())
      fetchSchedulerCharacterStateMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        schedulerState(`캐릭터-${ocid}`),
      )
      const entry = {
        active: true,
        kind: 'contents' as const,
        nowCount: 1,
        maxCount: 0,
        questState: null,
        lastUpdatedBucket: '2026-07-09',
      }
      mergeSchedulerStateMock.mockImplementation((input: { fresh: SchedulerCharacterState }) => ({
        characterState: input.fresh,
        worldLedgerUpdates: {},
        accountLedgerUpdates: { epic_dungeon_nightmare_paradise: entry },
      }))

      await syncSchedules(['ocid-1', 'ocid-2'])

      expect(setAccountSharedProgressEntryMock).toHaveBeenCalledWith('acc-1', 'epic_dungeon_nightmare_paradise', entry)
      expect(setAccountSharedProgressEntryMock).toHaveBeenCalledWith('acc-2', 'epic_dungeon_nightmare_paradise', entry)
    })

    // RN 은 계정을 고르는 단계가 없어 selectedAccountId 가 영영 null 이다.
    it('selectedAccountId 가 없어도 동기화한다. 계정을 고른 적 없는 설치본', async () => {
      getAuthConfigMock.mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key-1', loginId: null }] })
      fetchCharacterListMock.mockResolvedValue([account('acc-9', [mockCharacter('ocid-1')])])
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))

      const results = await syncSchedules(['ocid-1'])

      expect(results.map((result) => result.ocid)).toEqual(['ocid-1'])
      expect(getAccountSharedProgressMock).toHaveBeenCalledWith('acc-9')
    })

    // 이 파일의 나머지 케이스가 전부 단일 계정이지만 그것들은 결과만 본다. 이 케이스는 호출
    // 수와 순서까지 고정한다.
    it('단일 계정 입력에서는 호출 수·순서·원장 키가 지금과 같다 (웹뷰 앱 회귀 가드)', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2'), mockCharacter('ocid-3')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchSchedulerCharacterStateMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        schedulerState(`캐릭터-${ocid}`),
      )
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        basicProfile({ name: `갱신-${ocid}`, level: 293 }),
      )

      const results = await syncSchedules(['ocid-3', 'ocid-1'])

      // 순서는 ocids 배열이 아니라 **계정 목록 순서**다(지금 동작 그대로. 표시 순서를 다시
      // 세우는 일은 RN 화면 셀렉터의 몫이다).
      expect(results.map((result) => result.ocid)).toEqual(['ocid-1', 'ocid-3'])
      expect(fetchCharacterListMock).toHaveBeenCalledTimes(1)
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(2)
      expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(2)
      expect(getAccountSharedProgressMock).toHaveBeenCalledTimes(2)
      expect(getAccountSharedProgressMock).toHaveBeenCalledWith('acc-1')
      expect(readBasic('ocid-1')).toBeDefined()
      expect(readBasic('ocid-3')).toBeDefined()
    })
  })
})

describe('getCharacterPickerRoster (: 캐시 우선 + 스트리밍 갱신)', () => {
  /**
   * 끝을 기다리지 않는 조회. 목록이 영영 안 오는 케이스는 다음 케이스의 `queryClient.clear()` 가 그 `character/list`
   * 조회를 취소해 거부로 끝나므로 여기서 삼킨다. 안 삼키면 처리되지 않은 거부가 다음 케이스를 깨뜨린다.
   */
  function startPicker(onUpdate: jest.Mock): void {
    void getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' }).catch(() => undefined)
  }

  describe(': 캐싱된 전체 캐릭터 stub으로 mockCharacter/list 대기 중에도 즉시 표시', () => {
    it('쿼리 캐시에 이 계정의 basic 이 있으면 character/list 응답 전에 stub 목록으로 먼저 onUpdate 한다', async () => {
      fetchCharacterListMock.mockImplementation(() => new Promise(() => {})) // 절대 resolve 안 함
      seenIn('acc-1', ['ocid-1'])
      seedBasic('ocid-1', { profile: basicProfile({ name: '캐싱된캐릭', level: 180 }), cachedAt: STALE_CACHED_AT })

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      expect(onUpdate).toHaveBeenCalledWith([
        { ocid: 'ocid-1', name: '캐싱된캐릭', level: 180, imageUrl: basicProfile({ name: '캐싱된캐릭', level: 180 }).imageUrl },
      ])
      // 자격을 고르는 자리가 async 층을 하나 더 거쳐(`currentCredential` 이 토큰을 챙긴다)
      // 조회 시작이 stub 방출보다 한 틱 늦다. 이 케이스가 지키는 것은 **목록 응답 전에 stub 이
      // 먼저 나간다** 이고(목록은 영영 resolve 안 한다) 그것은 그대로다.
      await waitFor(() => expect(fetchCharacterListMock).toHaveBeenCalled())
    })

    it('추적 여부와 무관하게 이 계정의 캐시된 ocid 가 전부 stub 목록에 든다', async () => {
      fetchCharacterListMock.mockImplementation(() => new Promise(() => {}))
      seenIn('acc-1', ['ocid-1', 'ocid-2'])
      for (const ocid of ['ocid-1', 'ocid-2']) {
        seedBasic(ocid, { profile: basicProfile({ name: `캐릭-${ocid}`, level: 100 }), cachedAt: STALE_CACHED_AT })
      }

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      const stub = onUpdate.mock.calls[0][0] as Array<{ ocid: string }>
      expect(stub.map((entry) => entry.ocid).sort()).toEqual(['ocid-1', 'ocid-2'])
    })

    it('캐시된 캐릭터의 access_flag 가 false 면 stub 목록에서 제외된다', async () => {
      fetchCharacterListMock.mockImplementation(() => new Promise(() => {}))
      seenIn('acc-1', ['ocid-1'])
      seedBasic('ocid-1', {
        profile: { ...basicProfile({ name: '비공개', level: 999 }), accessFlag: false },
        cachedAt: STALE_CACHED_AT,
      })

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      // stub 단계는 목록 조회보다 앞이다. 목록이 불렸으면 stub 단계는 지나갔다.
      await waitFor(() => expect(fetchCharacterListMock).toHaveBeenCalled())
      expect(onUpdate).not.toHaveBeenCalled()
    })

    it('캐시에 이 계정의 캐릭터가 없으면 stub 을 방출하지 않고 곧바로 character/list 를 기다린다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [])])
      const onUpdate = jest.fn()

      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      // stub 방출이 없었다. 목록 응답 뒤의 빈 목록 한 번뿐이다.
      expect(onUpdate).toHaveBeenCalledTimes(1)
      expect(onUpdate).toHaveBeenCalledWith([])
    })

    // 쿼리 캐시는 계정을 모른다. 소속 기록으로 거르지 않으면 계정을 바꿨을 때 이전 계정 캐릭터가 먼저 그려진다.
    it('다른 계정 소속으로 적힌 캐릭터는 stub 에 안 선다', async () => {
      fetchCharacterListMock.mockImplementation(() => new Promise(() => {}))
      getCharacterAccountSightingsMock.mockResolvedValue([
        { ocid: 'ocid-1', name: 'ocid-1', accountId: 'acc-1', firstSeenOn: '2026-07-01', lastSeenOn: '2026-07-10' },
        { ocid: 'ocid-9', name: 'ocid-9', accountId: 'acc-2', firstSeenOn: '2026-07-01', lastSeenOn: '2026-07-10' },
      ])
      seedBasic('ocid-1', { profile: basicProfile({ name: '이계정', level: 200 }), cachedAt: STALE_CACHED_AT })
      seedBasic('ocid-9', { profile: basicProfile({ name: '남의계정', level: 280 }), cachedAt: STALE_CACHED_AT })

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      expect((onUpdate.mock.calls[0][0] as CharacterPickerEntry[]).map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })

    // 월드 리프로 목록에서 빠진 캐릭터는 소속 기록의 마지막 본 날이 멈춘다. 세우면 열 때마다 떴다가 목록 응답 뒤에 사라진다.
    it('마지막으로 받은 목록에 없던 캐릭터는 stub 에 안 선다', async () => {
      fetchCharacterListMock.mockImplementation(() => new Promise(() => {}))
      getCharacterAccountSightingsMock.mockResolvedValue([
        { ocid: 'ocid-1', name: 'ocid-1', accountId: 'acc-1', firstSeenOn: '2026-07-01', lastSeenOn: '2026-07-10' },
        { ocid: 'ocid-8', name: 'ocid-8', accountId: 'acc-1', firstSeenOn: '2026-07-01', lastSeenOn: '2026-07-03' },
      ])
      seedBasic('ocid-1', { profile: basicProfile({ name: '남은캐릭', level: 200 }), cachedAt: STALE_CACHED_AT })
      seedBasic('ocid-8', { profile: basicProfile({ name: '리프한캐릭', level: 280 }), cachedAt: STALE_CACHED_AT })

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      expect((onUpdate.mock.calls[0][0] as CharacterPickerEntry[]).map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })

    // 소속 기록은 SQLite 다. 못 읽어도 피커는 서야 하므로 stub 만 건너뛰고 목록을 기다린다.
    it('소속 기록을 못 읽으면 stub 을 건너뛰고 character/list 를 기다린다', async () => {
      fetchCharacterListMock.mockImplementation(() => new Promise(() => {}))
      getCharacterAccountSightingsMock.mockRejectedValue(new Error('sqlite'))
      seedBasic('ocid-1', { profile: basicProfile({ name: '캐싱된캐릭', level: 180 }), cachedAt: STALE_CACHED_AT })

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(fetchCharacterListMock).toHaveBeenCalled())
      expect(onUpdate).not.toHaveBeenCalled()
    })

    // 캐시로 활성이 확인된 캐릭터만 남는다. `character/list` 응답 시점에 캐시 없는 캐릭터까지
    // 채워 넣지 않는다.
    it('mockCharacter/list 응답이 도착해도 캐시로 활성이 확인된 캐릭터만 담긴 목록으로 교체된다', async () => {
      const characters = [mockCharacter('ocid-1', '캐싱된캐릭'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      seenIn('acc-1', ['ocid-1'])
      seedBasic('ocid-1', { profile: basicProfile({ name: '캐싱된캐릭', level: 180 }), cachedAt: STALE_CACHED_AT })
      fetchCharacterBasicMock.mockImplementation(() => new Promise(() => {}))

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate.mock.calls.length).toBeGreaterThanOrEqual(2))
      const afterCharacterList = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(afterCharacterList.map((entry) => entry.ocid)).toEqual(['ocid-1'])
      expect(afterCharacterList).toEqual([
        {
          ocid: 'ocid-1',
          name: '캐싱된캐릭',
          level: 180,
          imageUrl: basicProfile({ name: '캐싱된캐릭', level: 180 }).imageUrl,
          world: '베라',
          worldKey: 'bera',
          jobClass: '렌',
        },
      ])
    })
  })

  // 닉네임을 다른 캐릭터로 옮긴 뒤에도 캐시와 `character/basic` 은 옛 이름이다.
  it('목록 응답 뒤의 후보 이름은 basic 을 받기 전에도 받은 뒤에도 character/list 의 것이다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
    seedBasic('ocid-1', { profile: basicProfile({ name: '옛이름', level: 180 }), cachedAt: STALE_CACHED_AT })
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '옛이름', level: 293 }))

    const onUpdate = jest.fn()
    await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    const names = onUpdate.mock.calls.map(([entries]) => (entries as CharacterPickerEntry[]).map((entry) => entry.name))
    expect(names.length).toBeGreaterThan(1)
    expect(names.every((one) => one.join() === '캐릭터-ocid-1')).toBe(true)
  })

  // 후보 행 2줄의 직업. 목록 전 stub 은 캐시가 기억하는 직업을, 목록 뒤에는 `character/list` 가 준 직업을 싣는다.
  describe('후보 항목의 직업', () => {
    it('목록 응답 전 stub 은 캐시의 직업을 싣는다', async () => {
      fetchCharacterListMock.mockImplementation(() => new Promise(() => {}))
      seenIn('acc-1', ['ocid-1'])
      seedBasic('ocid-1', {
        profile: basicProfile({ name: '캐싱된캐릭', level: 180, jobClass: '아크메이지(썬,콜)' }),
        cachedAt: STALE_CACHED_AT,
      })

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      const stub = onUpdate.mock.calls[0][0] as CharacterPickerEntry[]
      expect(stub[0]?.jobClass).toBe('아크메이지(썬,콜)')
    })

    it('목록 응답 뒤에는 캐시가 직업을 몰라도 character/list 의 직업을 싣는다', async () => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      seedBasic('ocid-1', {
        profile: basicProfile({ name: '캐싱된캐릭', level: 180 }),
        cachedAt: STALE_CACHED_AT,
      })
      fetchCharacterBasicMock.mockImplementation(() => new Promise(() => {}))

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      const live = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(live[0]?.jobClass).toBe('렌')
    })
  })

  // 조회 불가 캐릭터(400 OPENAPI00003)를 목록에서 빼지 않는다. 빼면 trackedOcids에
  // 남은 그 ocid를 사용자가 해제할 방법이 없다.
  // 월드 이전으로 남겨진 ocid. `character/list` 에서 빠졌으므로 위 경로들은 이 캐릭터를 한 번도
  // 안 부른다. 아무도 안 물으면 표식도 안 서고 화면은 캐시로 멀쩡한 행을 그린다.
  describe('목록에 없는 추적 ocid', () => {
    const 옛ocid = 'stranded-ocid'

    async function setTrackedOcids(ocids: string[]): Promise<void> {
      await prefs.set('trackedCharacters', JSON.stringify(ocids))
    }

    function 챌린저스캐릭터(ocid: string): MapleCharacter {
      return { ocid, name: '지내우시', world: '챌린저스2', worldKey: 'challengers_2', jobClass: '레테', level: 285 }
    }

    beforeEach(() => {
      useWorldLeapStore.getState().reset()
      getCharacterProfilesMock.mockResolvedValue(new Map())
    })

    it('로스터에 없는 추적 ocid 를 따로 물어 조회 불가를 원장에 남긴다', async () => {
      await setTrackedOcids([옛ocid])
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 옛ocid) throw new NexonNoCharacterError('캐릭터가 없습니다')
        return basicProfile({ name: '정상', level: 250 })
      })

      await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

      const { getScheduleProbeLedger } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
      expect((await getScheduleProbeLedger(옛ocid, new Date(NOW))).unavailable).toBe(true)
    })

    // 다른 계정 캐릭터를 죽었다고 읽으면 계정을 바꾸는 순간 전원이 조회 불가가 된다.
    it('다른 계정 목록에 있으면 안 묻는다', async () => {
      await setTrackedOcids([옛ocid])
      fetchCharacterListMock.mockResolvedValue([
        account('acc-1', [mockCharacter('ocid-1')]),
        account('acc-2', [mockCharacter(옛ocid)]),
      ])
      fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '정상', level: 250 }))

      await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

      expect(fetchCharacterBasicMock).not.toHaveBeenCalledWith(expect.anything(), 옛ocid, expect.anything())
    })

    // 이미 확정된 사실이라 다시 부를 이유가 없다. 화면을 열 때마다 한 건씩 새면 안 된다.
    it('원장에 이미 조회 불가로 적혀 있으면 다시 안 부른다', async () => {
      await setTrackedOcids([옛ocid])
      const { markScheduleProbeUnavailable } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
      await markScheduleProbeUnavailable(옛ocid)
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [])])

      await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

      expect(fetchCharacterBasicMock).not.toHaveBeenCalledWith(expect.anything(), 옛ocid, expect.anything())
    })

    it('월드 리프로 보이면 물어볼 후보를 세운다', async () => {
      await setTrackedOcids([옛ocid])
      const 새캐릭터 = { ...챌린저스캐릭터('new-ocid'), world: '엘리시움', worldKey: 'elysium' }
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [새캐릭터])])
      getCharacterProfilesMock.mockResolvedValue(
        new Map([[옛ocid, { ocid: 옛ocid, name: '지내우시', world: '챌린저스2', worldKey: 'challengers_2', jobClass: '레테', level: 285, imageUrl: '', updatedAt: NOW }]]),
      )
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 옛ocid) throw new NexonNoCharacterError('캐릭터가 없습니다')
        return basicProfile({ name: '지내우시', level: 285 })
      })

      await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

      expect(useWorldLeapStore.getState().notices).toMatchObject([
        {
          kind: 'confirmed',
          from: { ocid: 옛ocid },
          to: { ocid: 'new-ocid' },
        },
      ])
    })

    // `job_class` 는 이 기능과 함께 생긴 칸이라 옛 기기의 행에는 비어 있다. 그런데 이전으로
    // 남겨진 캐릭터는 다시 조회할 길이 없어 그 칸이 영영 안 채워진다. 정확히 이 기능이 겨냥한
    // 캐릭터만 판정에서 빠지므로, 아직 남아 있는 5분 캐시에서 메운다.
    it('스냅샷에 직업이 없으면 캐릭터 캐시에서 메워 판정한다', async () => {
      await setTrackedOcids([옛ocid])
      const 새캐릭터 = { ...챌린저스캐릭터('new-ocid'), world: '엘리시움', worldKey: 'elysium' }
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [새캐릭터])])
      seedBasic(옛ocid, { profile: basicProfile({ name: '지내우시', level: 285, jobClass: '레테' }), cachedAt: STALE_CACHED_AT })
      getCharacterProfilesMock.mockResolvedValue(
        new Map([[옛ocid, { ocid: 옛ocid, name: '지내우시', world: '챌린저스2', worldKey: 'challengers_2', jobClass: null, level: 285, imageUrl: '', updatedAt: NOW }]]),
      )
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 옛ocid) throw new NexonNoCharacterError('캐릭터가 없습니다')
        return basicProfile({ name: '지내우시', level: 285 })
      })

      await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

      expect(useWorldLeapStore.getState().notices).toMatchObject([{ kind: 'confirmed', to: { ocid: 'new-ocid' } }])
    })

    // 스냅샷이 통째로 없는 기기도 있다(기록만 있고 프로필을 쓴 적 없는 경우). 캐시가 들고 있으면
    // 그것으로 선다.
    it('스냅샷이 아예 없어도 캐릭터 캐시만으로 판정한다', async () => {
      await setTrackedOcids([옛ocid])
      const 새캐릭터 = { ...챌린저스캐릭터('new-ocid'), world: '엘리시움', worldKey: 'elysium' }
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [새캐릭터])])
      seedBasic(옛ocid, {
        profile: { ...basicProfile({ name: '지내우시', level: 285, jobClass: '레테' }), world: '챌린저스2', worldKey: 'challengers_2' },
        cachedAt: STALE_CACHED_AT,
      })
      getCharacterProfilesMock.mockResolvedValue(new Map())
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 옛ocid) throw new NexonNoCharacterError('캐릭터가 없습니다')
        return basicProfile({ name: '지내우시', level: 285 })
      })

      await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

      expect(useWorldLeapStore.getState().notices).toMatchObject([{ kind: 'confirmed', to: { ocid: 'new-ocid' } }])
    })

    // 같은 월드의 짝은 지우고 다시 만든 캐릭터다.
    it('짝이 같은 월드에 있으면 후보를 안 세운다', async () => {
      await setTrackedOcids([옛ocid])
      fetchCharacterListMock.mockResolvedValue([
        account('acc-1', [{ ...챌린저스캐릭터('new-ocid'), world: '엘리시움', worldKey: 'elysium' }]),
      ])
      getCharacterProfilesMock.mockResolvedValue(
        new Map([[옛ocid, { ocid: 옛ocid, name: '지내우시', world: '엘리시움', worldKey: 'elysium', jobClass: '레테', level: 285, imageUrl: '', updatedAt: NOW }]]),
      )
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 옛ocid) throw new NexonNoCharacterError('캐릭터가 없습니다')
        return basicProfile({ name: '지내우시', level: 285 })
      })

      await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

      expect(useWorldLeapStore.getState().notices).toEqual([])
    })
  })

  describe('조회 불가 캐릭터(OPENAPI00003)', () => {
    // 남기는 목적이 **해제 경로 확보**였으므로 추적 중일 때만 남긴다.
    // 추적 중이 아니면 고를 이유도 해제할 필요도 없어 목록에서 뺀다.
    async function setTrackedOcids(ocids: string[]): Promise<void> {
      await prefs.set('trackedCharacters', JSON.stringify(ocids))
    }

    it('추적 중이면 목록에서 빼지 않고 unavailable 항목으로 남긴다. 해제 경로', async () => {
      await setTrackedOcids(['ocid-2'])
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 'ocid-2') {
          throw new NexonBadRequestError('조회할 수 없는 ocid', 'OPENAPI00003')
        }
        return basicProfile({ name: '정상', level: 250 })
      })

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      const emitted = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(emitted.map((entry) => entry.ocid).sort()).toEqual(['ocid-1', 'ocid-2'])

      const unavailable = emitted.find((entry) => entry.ocid === 'ocid-2')
      // mockCharacter/list가 준 이름·레벨·월드는 쓸 수 있다(basic만 실패한 것이다)
      expect(unavailable).toEqual({
        ocid: 'ocid-2',
        name: '캐릭터-ocid-2',
        level: 200,
        imageUrl: null,
        world: '베라',
        worldKey: 'bera',
        jobClass: '렌',
        unavailable: true,
      })
      expect(emitted.find((entry) => entry.ocid === 'ocid-1')?.unavailable).toBeUndefined()
    })

    it('추적 중이 아니면 목록에 넣지 않는다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 'ocid-2') {
          throw new NexonBadRequestError('조회할 수 없는 ocid', 'OPENAPI00003')
        }
        return basicProfile({ name: '정상', level: 250 })
      })

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      const emitted = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(emitted.map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })

    it('조회 불가 항목은 목록 맨 뒤로 보낸다. 정상 후보를 밀어내지 않는다', async () => {
      await setTrackedOcids(['ocid-high'])
      const characters = [mockCharacter('ocid-low'), mockCharacter('ocid-high')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        // 레벨이 더 높은 쪽이 조회 불가여도 뒤로 간다
        if (ocid === 'ocid-high') throw new NexonBadRequestError('x', 'OPENAPI00003')
        return basicProfile({ name: '낮은레벨', level: 10 })
      })

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      const emitted = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(emitted.map((entry) => entry.ocid)).toEqual(['ocid-low', 'ocid-high'])
    })

    it('그 외 개별 실패(네트워크)는 지금처럼 목록에 넣지 않는다. 조회 불가와 구분한다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 'ocid-2') throw new NexonNetworkError('offline')
        return basicProfile({ name: '정상', level: 250 })
      })

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      const emitted = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(emitted.map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })
  })

  it('계정에 캐릭터가 없으면 mockCharacter/basic을 호출하지 않고 onUpdate([])를 한 번 호출한다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [])])
    const onUpdate = jest.fn()

    await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    expect(onUpdate).toHaveBeenCalledWith([])
    expect(fetchCharacterBasicMock).not.toHaveBeenCalled()
  })

  it('캐시된 캐릭터는 mockCharacter/basic 응답을 기다리지 않고 첫 onUpdate에 즉시 포함된다', async () => {
    const characters = [mockCharacter('ocid-1', '캐시캐릭')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    seenIn('acc-1', ['ocid-1'])
    seedBasic('ocid-1', {
      profile: basicProfile({ name: '캐시캐릭', level: 150 }),
      cachedAt: STALE_CACHED_AT,
    })
    fetchCharacterBasicMock.mockImplementation(() => new Promise(() => {})) // 절대 resolve 안 함

    const onUpdate = jest.fn()
    startPicker(onUpdate)

    // 첫 방출(stub)은 mockCharacter/basic 응답 없이도 캐시 값만으로 이뤄진다
    await waitFor(() => expect(onUpdate).toHaveBeenCalled())
    expect(onUpdate.mock.calls[0][0]).toEqual([
      { ocid: 'ocid-1', name: '캐시캐릭', level: 150, imageUrl: basicProfile({ name: '캐시캐릭', level: 150 }).imageUrl },
    ])

    // mockCharacter/list 응답 이후 방출도 캐시 값(+ world)을 그대로 유지한다
    await waitFor(() => expect(onUpdate.mock.calls.length).toBeGreaterThanOrEqual(2))
    expect(onUpdate.mock.calls.at(-1)?.[0]).toEqual([
      { ocid: 'ocid-1', name: '캐시캐릭', level: 150, imageUrl: basicProfile({ name: '캐시캐릭', level: 150 }).imageUrl, world: '베라', worldKey: 'bera', jobClass: '렌' },
    ])
  })

  // 캐시로 활성이 확인된 캐릭터만 남는다.
  it('캐시가 없는 캐릭터는 mockCharacter/basic으로 활성이 확인되기 전까지 어떤 방출에도 포함되지 않는다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    seenIn('acc-1', ['ocid-1'])
    seedBasic('ocid-1', { profile: basicProfile({ name: '캐시캐릭', level: 150 }), cachedAt: STALE_CACHED_AT })
    const resolvers: Array<(profile: ReturnType<typeof basicProfile>) => void> = []
    fetchCharacterBasicMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve)
        }),
    )

    const onUpdate = jest.fn()
    const promise = getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    await waitFor(() => expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(2))
    for (const [entries] of onUpdate.mock.calls) {
      expect((entries as CharacterPickerEntry[]).map((entry) => entry.ocid)).toEqual(['ocid-1'])
    }

    // mockCharacter/basic이 활성을 확인해준 뒤에야 목록에 들어온다
    resolvers[0](basicProfile({ name: '캐시캐릭', level: 150 }))
    resolvers[1](basicProfile({ name: '새캐릭', level: 250 }))
    await promise

    const last = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
    expect(last.map((entry) => entry.ocid)).toEqual(['ocid-2', 'ocid-1'])
  })

  // 후보 자격은 access_flag 게이트가 아니라 활동 관측이다.
  // access_flag: true 면 즉시 통과(충분조건), false 면 최근 14일 완료 기록을 한 번 더 본다.
  describe('후보 자격. 활동 관측', () => {
    async function primeLedger(ocid: string, dateKey: string, hasCompletion: boolean): Promise<void> {
      const { recordScheduleProbe } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
      await recordScheduleProbe(ocid, dateKey, {
        kind: 'observed',
        hasCompletion,
        sections: { daily: false, weekly: false, weeklyBoss: false, monthlyBoss: false },
      })
    }

    function completedState(): SchedulerCharacterState {
      return {
        ...schedulerState('휴면캐릭'),
        dailyContents: [
          {
            contentKey: 'daily_quest_lacheln',
            apiName: '[일일 퀘스트] 레헬른의 평온한 밤',
            kind: 'quest',
            isRegistered: true,
            nowCount: 0,
            maxCount: 0,
            questState: 2,
          },
        ],
      }
    }

    it('access_flag: false여도 최근 14일 완료 기록이 있으면 목록에 넣는다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockResolvedValue({
        ...basicProfile({ name: '휴면캐릭', level: 250 }),
        accessFlag: false,
      })
      // 원장이 비어 스윕이 돈다. 완료가 첫 날짜에 있어도 13일이 다 나간다. 조기 종료를 포기한
      // 자리다. 옛 직렬 루프에서는 이 값이 1이었다.
      fetchSchedulerCharacterStateMock.mockResolvedValue(completedState())

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      const emitted = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(emitted.map((entry) => entry.ocid)).toEqual(['ocid-1'])
      expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(13)
    })

    it('최근 14일 내내 완료 기록이 없고 추적 중도 아니면 목록에서 뺀다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockResolvedValue({
        ...basicProfile({ name: '휴면캐릭', level: 250 }),
        accessFlag: false,
      })
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('휴면캐릭'))

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      expect(onUpdate.mock.calls.at(-1)?.[0]).toEqual([])
    })

    // 조회가 실패한 것은 자격이 없다고 확인한 것이 아니다. 빼면 활동 중인 캐릭터가 실패 때문에 사라진다.
    it('조회가 실패해 판정을 보류한 캐릭터는 목록에 둔다', async () => {
      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockResolvedValue({
        ...basicProfile({ name: '로그인캐릭', level: 250 }),
        accessFlag: false,
      })
      fetchSchedulerCharacterStateMock.mockRejectedValue(new NexonNetworkError('503'))

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      const emitted = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(emitted.map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })

    it('자격이 없어도 추적 중이면 남긴다. 해제 경로', async () => {
      await prefs.set('trackedCharacters', JSON.stringify(['ocid-1']))

      const characters = [mockCharacter('ocid-1')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockResolvedValue({
        ...basicProfile({ name: '휴면캐릭', level: 250 }),
        accessFlag: false,
      })
      fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('휴면캐릭'))

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      const emitted = onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]
      expect(emitted.map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })

    it('stub 단계는 원장만 읽어 판정한다. 네트워크 없이 자격 있는 캐릭터를 먼저 그린다', async () => {
      await primeLedger('ocid-2', '2026-07-10', true)

      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      seenIn('acc-1', ['ocid-1', 'ocid-2'])
      for (const ocid of ['ocid-1', 'ocid-2']) {
        seedBasic(ocid, {
          profile: {
            ...basicProfile({ name: ocid === 'ocid-1' ? '미접속무활동' : '미접속활동', level: 200 }),
            accessFlag: false,
          },
          cachedAt: STALE_CACHED_AT,
        })
      }
      fetchCharacterBasicMock.mockImplementation(() => new Promise(() => {}))

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      const first = onUpdate.mock.calls[0]?.[0] as CharacterPickerEntry[]
      expect(first.map((entry) => entry.ocid)).toEqual(['ocid-2'])
    })

    // 월드 이전으로 남겨진 ocid 를 추적에서 뺀 자리. 그 캐릭터는 `character/list` 에 없고 캐시에만
    // 남는데, 그 캐시의 `access_flag` 는 이전 **전**에 찍힌 `true` 다. 원장을 안 보고 그것을 믿으면
    // 후보 층에 한 번 섰다가 마지막 방출에서 사라진다.
    it('원장이 조회 불가로 굳힌 캐릭터는 캐시가 access_flag: true 여도 stub 에 안 선다', async () => {
      const { markScheduleProbeUnavailable } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
      await markScheduleProbeUnavailable('ocid-2')

      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
      seenIn('acc-1', ['ocid-1', 'ocid-2'])
      for (const ocid of ['ocid-1', 'ocid-2']) {
        seedBasic(ocid, {
          profile: basicProfile({ name: ocid === 'ocid-1' ? '멀쩡이' : '이전한캐릭', level: 285 }),
          cachedAt: STALE_CACHED_AT,
        })
      }
      fetchCharacterBasicMock.mockImplementation(() => new Promise(() => {}))

      const onUpdate = jest.fn()
      startPicker(onUpdate)

      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      for (const [entries] of onUpdate.mock.calls) {
        expect((entries as CharacterPickerEntry[]).map((entry) => entry.ocid)).toEqual(['ocid-1'])
      }
    })
  })

  it('캐시상 access_flag가 false이고 활동 기록도 없는 캐릭터는 모든 방출에서 제외된다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    seenIn('acc-1', ['ocid-1', 'ocid-2'])
    seedBasic('ocid-1', { profile: basicProfile({ name: '활성캐릭', level: 150 }), cachedAt: STALE_CACHED_AT })
    seedBasic('ocid-2', {
      profile: { ...basicProfile({ name: '비공개', level: 999 }), accessFlag: false },
      cachedAt: STALE_CACHED_AT,
    })
    fetchCharacterBasicMock.mockImplementation(() => new Promise(() => {}))

    const onUpdate = jest.fn()
    startPicker(onUpdate)

    await waitFor(() => expect(onUpdate.mock.calls.length).toBeGreaterThanOrEqual(2))
    for (const [entries] of onUpdate.mock.calls) {
      expect((entries as CharacterPickerEntry[]).map((entry) => entry.ocid)).toEqual(['ocid-1'])
    }
  })

  it('mockCharacter/basic 응답이 도착하면 값을 갱신하고 쿼리 캐시에 든다', async () => {
    const characters = [mockCharacter('ocid-1', '최신캐릭')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '최신캐릭', level: 293 }))

    const onUpdate = jest.fn()
    await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    const last = onUpdate.mock.calls.at(-1)?.[0]
    expect(last).toEqual([
      { ocid: 'ocid-1', name: '최신캐릭', level: 293, imageUrl: basicProfile({ name: '최신캐릭', level: 293 }).imageUrl, world: '베라', worldKey: 'bera', jobClass: '렌' },
    ])
    expect(readBasic('ocid-1')).toEqual(
      expect.objectContaining({ profile: basicProfile({ name: '최신캐릭', level: 293, jobClass: '렌' }) }),
    )
  })

  // 온보딩 한 바퀴(프로브 → 예열 → 피커)가 5분 안에 끝나면 피커는 방금 채워진
  // 캐시를 그대로 쓴다. 같은 캐릭터로 세 번 나가던 요청이 한 번이 된다.
  it('5분 TTL 안에 캐시된 캐릭터는 live 루프에서 mockCharacter/basic 을 부르지 않는다', async () => {
    const characters = [mockCharacter('ocid-1', '방금받음')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    seenIn('acc-1', ['ocid-1'])
    seedBasic('ocid-1', {
      profile: basicProfile({ name: '방금받음', level: 293 }),
      cachedAt: NOW,
    })

    const onUpdate = jest.fn()
    await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    expect(fetchCharacterBasicMock).not.toHaveBeenCalled()
    expect(readBasic('ocid-1')).toEqual({ profile: basicProfile({ name: '방금받음', level: 293 }), cachedAt: NOW })
    // 목록은 캐시 값으로 그대로 완성된다(+ mockCharacter/list 가 준 world).
    expect(onUpdate.mock.calls.at(-1)?.[0]).toEqual([
      {
        ocid: 'ocid-1',
        name: '방금받음',
        level: 293,
        imageUrl: basicProfile({ name: '방금받음', level: 293 }).imageUrl,
        world: '베라',
        worldKey: 'bera',
        jobClass: '렌',
      },
    ])
  })

  it('mockCharacter/basic 응답이 access_flag: false면 이후 목록에서 제외된다', async () => {
    const characters = [mockCharacter('ocid-1')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchCharacterBasicMock.mockResolvedValue({ ...basicProfile({ name: '숨김', level: 100 }), accessFlag: false })

    const onUpdate = jest.fn()
    await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    const last = onUpdate.mock.calls.at(-1)?.[0]
    expect(last).toEqual([])
  })

  // 개별 patch 스트리밍은 "보여줄 캐시가 있는" 웜 경로의 동작이다(콜드 경로는
  // 아래 describe에서 중간 방출 억제를 검증한다).
  it('mockCharacter/basic을 Promise.all로 뭉치지 않고 하나씩 끝나는 대로 onUpdate한다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2'), mockCharacter('ocid-3')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    seenIn('acc-1', ['ocid-1', 'ocid-2', 'ocid-3'])
    for (const ocid of ['ocid-1', 'ocid-2', 'ocid-3']) {
      seedBasic(ocid, { profile: basicProfile({ name: `캐시-${ocid}`, level: 100 }), cachedAt: STALE_CACHED_AT })
    }
    const resolvers: Array<(profile: ReturnType<typeof basicProfile>) => void> = []
    fetchCharacterBasicMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve)
        }),
    )

    const onUpdate = jest.fn()
    const promise = getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    await waitFor(() => expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(3))
    const callsBeforeAnyResolve = onUpdate.mock.calls.length

    resolvers[0](basicProfile({ name: '캐릭터1', level: 100 }))
    await waitFor(() => expect(onUpdate.mock.calls.length).toBeGreaterThan(callsBeforeAnyResolve))

    resolvers[1](basicProfile({ name: '캐릭터2', level: 200 }))
    resolvers[2](basicProfile({ name: '캐릭터3', level: 300 }))
    await promise
  })

  it('개별 실패는 기존 캐시 값을 유지한다', async () => {
    const characters = [mockCharacter('ocid-1', '캐시캐릭')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    seedBasic('ocid-1', {
      profile: basicProfile({ name: '캐시캐릭', level: 150 }),
      cachedAt: STALE_CACHED_AT,
    })
    fetchCharacterBasicMock.mockRejectedValue(new NexonNetworkError('timeout'))

    const onUpdate = jest.fn()
    await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' }).catch(() => undefined)

    const last = onUpdate.mock.calls.at(-1)?.[0]
    expect(last).toEqual([
      { ocid: 'ocid-1', name: '캐시캐릭', level: 150, imageUrl: basicProfile({ name: '캐시캐릭', level: 150 }).imageUrl, world: '베라', worldKey: 'bera', jobClass: '렌' },
    ])
  })

  describe('새로 부른 mockCharacter/basic 이 하나도 성공하지 못했을 때', () => {
    const 점검 = () => new NexonMaintenanceError('점검', 'game')

    async function setTrackedOcids(ocids: string[]): Promise<void> {
      await prefs.set('trackedCharacters', JSON.stringify(ocids))
    }

    const 부르기 = async () => {
      const onUpdate = jest.fn()
      const error = await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' }).then(
        () => null,
        (failure: unknown) => failure,
      )
      return { error, last: (onUpdate.mock.calls.at(-1)?.[0] ?? null) as CharacterPickerEntry[] | null }
    }

    beforeEach(() => {
      fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1'), mockCharacter('ocid-2')])])
    })

    // 삼키면 화면이 아무도 확인하지 못한 것을 `모두 조회할 수 없어요` 로 말한다.
    it('그 실패로 끝나고 빈 목록을 내보내지 않는다', async () => {
      fetchCharacterBasicMock.mockRejectedValue(점검())

      const { error, last } = await 부르기()

      expect(error).toBeInstanceOf(NexonMaintenanceError)
      expect(last).toBeNull()
    })

    it('받아 둔 후보는 내보낸 채로 둔다', async () => {
      seedBasic('ocid-1', { profile: basicProfile({ name: '캐시캐릭', level: 150 }), cachedAt: STALE_CACHED_AT })
      fetchCharacterBasicMock.mockRejectedValue(점검())

      const { error, last } = await 부르기()

      expect(error).toBeInstanceOf(NexonMaintenanceError)
      expect(last?.map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })

    it('하나라도 성공했으면 실패로 끝내지 않는다', async () => {
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 'ocid-1') throw 점검()
        return basicProfile({ name: '정상', level: 250 })
      })

      const { error, last } = await 부르기()

      expect(error).toBeNull()
      expect(last?.map((entry) => entry.ocid)).toEqual(['ocid-2'])
    })

    it('5분 안에 받아 둔 값은 성공으로 세지 않는다', async () => {
      seedBasic('ocid-1', { profile: basicProfile({ name: '캐릭터-ocid-1', level: 150 }), cachedAt: NOW })
      fetchCharacterBasicMock.mockRejectedValue(점검())

      const { error, last } = await 부르기()

      expect(error).toBeInstanceOf(NexonMaintenanceError)
      expect(last?.map((entry) => entry.ocid)).toEqual(['ocid-1'])
    })

    it('모두 조회 불가면 실패가 아니다', async () => {
      fetchCharacterBasicMock.mockRejectedValue(new NexonBadRequestError('x', 'OPENAPI00003'))

      const { error, last } = await 부르기()

      expect(error).toBeNull()
      expect(last).toEqual([])
    })

    it('추적 중인 캐릭터는 character/list 의 값으로 남긴다. 조회 불가가 아니다', async () => {
      await setTrackedOcids(['ocid-1'])
      fetchCharacterBasicMock.mockRejectedValue(점검())

      const { last } = await 부르기()

      expect(last).toEqual([
        { ocid: 'ocid-1', name: '캐릭터-ocid-1', level: 200, imageUrl: null, world: '베라', worldKey: 'bera', jobClass: '렌' },
      ])
    })

    // 표시가 없으면 선택에서 뺀 캐릭터가 아래 후보 칸에 고를 수 있는 것처럼 선다.
    it('이미 조회 불가로 적힌 추적 캐릭터는 조회 불가로 남긴다', async () => {
      await setTrackedOcids(['ocid-1'])
      const { markScheduleProbeUnavailable } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
      await markScheduleProbeUnavailable('ocid-1')
      fetchCharacterBasicMock.mockRejectedValue(점검())

      const { last } = await 부르기()

      expect(last).toMatchObject([{ ocid: 'ocid-1', name: '캐릭터-ocid-1', unavailable: true }])
    })
  })

  it('한 캐릭터에서 401(NexonAuthError)이 발생하면 전체를 에러로 던진다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
      if (ocid === 'ocid-1') throw new NexonAuthError('invalid')
      return basicProfile({ name: '정상캐릭', level: 100 })
    })

    await expect(getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })).rejects.toMatchObject({
      failure: expect.any(NexonAuthError),
      apiKey: 'key-1',
    })
  })

  it('한 캐릭터에서 429(NexonRateLimitError)가 발생하면 전체를 에러로 던진다', async () => {
    const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
      if (ocid === 'ocid-1') throw new NexonRateLimitError('rate limited')
      return basicProfile({ name: '정상캐릭', level: 100 })
    })

    await expect(getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })).rejects.toMatchObject({
      failure: expect.any(NexonRateLimitError),
      apiKey: 'key-1',
    })
  })

  describe(': access_flag 확인된 캐릭터만 방출 + 콜드 스타트 중간 방출 억제', () => {
    it('웜 캐시. mockCharacter/list 응답 전 stub을 방출하고, 이후 응답마다 추가로 방출한다(SWR 유지)', async () => {
      const characters = [mockCharacter('ocid-1', '최신-1'), mockCharacter('ocid-2', '최신-2')]
      let resolveList: (accounts: MapleAccount[]) => void = () => {}
      fetchCharacterListMock.mockImplementation(
        () =>
          new Promise<MapleAccount[]>((resolve) => {
            resolveList = resolve
          }),
      )
      seenIn('acc-1', ['ocid-1', 'ocid-2'])
      for (const ocid of ['ocid-1', 'ocid-2']) {
        seedBasic(ocid, { profile: basicProfile({ name: `캐시-${ocid}`, level: 100 }), cachedAt: STALE_CACHED_AT })
      }
      const resolvers: Array<(profile: ReturnType<typeof basicProfile>) => void> = []
      fetchCharacterBasicMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvers.push(resolve)
          }),
      )

      const onUpdate = jest.fn()
      const promise = getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      // ① stub. mockCharacter/list 응답을 기다리지 않고 즉시
      await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1))
      expect(fetchCharacterBasicMock).not.toHaveBeenCalled()

      // ② mockCharacter/list 응답 시점에 추가 방출
      // 자격 고르기가 한 틱 늦어져, 조회가 시작되기 전에 resolve 하면 아무 일도 안 일어난다.
      await waitFor(() => expect(fetchCharacterListMock).toHaveBeenCalled())
      resolveList([account('acc-1', characters)])
      await waitFor(() => expect(onUpdate.mock.calls.length).toBeGreaterThanOrEqual(2))
      await waitFor(() => expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(2))
      const callsBeforeAnyResolve = onUpdate.mock.calls.length

      // ③ mockCharacter/basic 응답마다 개별 patch 방출
      resolvers[0](basicProfile({ name: '최신-1', level: 250 }))
      await waitFor(() => expect(onUpdate.mock.calls.length).toBeGreaterThan(callsBeforeAnyResolve))

      resolvers[1](basicProfile({ name: '최신-2', level: 240 }))
      await promise

      expect(onUpdate.mock.calls.length).toBeGreaterThanOrEqual(4)
      expect(onUpdate.mock.calls.at(-1)?.[0]).toEqual([
        { ocid: 'ocid-1', name: '최신-1', level: 250, imageUrl: basicProfile({ name: '최신-1', level: 250 }).imageUrl, world: '베라', worldKey: 'bera', jobClass: '렌' },
        { ocid: 'ocid-2', name: '최신-2', level: 240, imageUrl: basicProfile({ name: '최신-2', level: 240 }).imageUrl, world: '베라', worldKey: 'bera', jobClass: '렌' },
      ])
    })

    // 아래 둘은 **콜드 스타트에서는 완료 후 1회만** 을 단언하던 자리다. ③에 담기는
    // 항목은 mockCharacter/basic 응답과 자격 판정을 통과한 **확인된** 것이라, 형제를 기다릴 이유가 없다.
    it('콜드 캐시. 확인된 캐릭터는 형제를 기다리지 않고 그 자리에서 방출한다', async () => {
      const characters = [mockCharacter('ocid-1', '캐릭1'), mockCharacter('ocid-2', '캐릭2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      const resolvers: Array<(profile: ReturnType<typeof basicProfile>) => void> = []
      fetchCharacterBasicMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvers.push(resolve)
          }),
      )

      const onUpdate = jest.fn()
      const promise = getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      // 아직 한 건도 확인하지 못했다. 빈 목록은 흘리지 않는다.
      await waitFor(() => expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(2))
      expect(onUpdate).not.toHaveBeenCalled()

      // 첫 캐릭터가 확인되는 즉시 그 한 건만으로 방출한다. 둘째는 아직 응답 전이다.
      resolvers[0](basicProfile({ name: '캐릭1', level: 250 }))
      await waitFor(() => expect(onUpdate).toHaveBeenCalled())
      expect((onUpdate.mock.calls[0][0] as CharacterPickerEntry[]).map((entry) => entry.name)).toEqual(['캐릭1'])

      resolvers[1](basicProfile({ name: '캐릭2', level: 240 }))
      await promise

      expect(onUpdate.mock.calls.at(-1)?.[0]).toEqual([
        { ocid: 'ocid-1', name: '캐릭1', level: 250, imageUrl: basicProfile({ name: '캐릭1', level: 250 }).imageUrl, world: '베라', worldKey: 'bera', jobClass: '렌' },
        { ocid: 'ocid-2', name: '캐릭2', level: 240, imageUrl: basicProfile({ name: '캐릭2', level: 240 }).imageUrl, world: '베라', worldKey: 'bera', jobClass: '렌' },
      ])
    })

    it('콜드 캐시. 캐시에 ocid 가 있어도 전부 access_flag: false 면 stub 을 흘리지 않는다', async () => {
      const characters = [mockCharacter('ocid-1', '이제활성'), mockCharacter('ocid-2', '이제활성2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      seenIn('acc-1', ['ocid-1', 'ocid-2'])
      for (const ocid of ['ocid-1', 'ocid-2']) {
        seedBasic(ocid, {
          profile: { ...basicProfile({ name: '비공개', level: 999 }), accessFlag: false },
          cachedAt: STALE_CACHED_AT,
        })
      }
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        ocid === 'ocid-1' ? basicProfile({ name: '이제활성', level: 210 }) : basicProfile({ name: '이제활성2', level: 205 }),
      )

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      // 자격 미확인 캐시는 어떤 방출에도 안 들어간다. `비공개`가 한 번도 안 보인다.
      const emittedNames = new Set(
        onUpdate.mock.calls.flatMap(([entries]) => (entries as CharacterPickerEntry[]).map((entry) => entry.name)),
      )
      expect(emittedNames).toEqual(new Set(['이제활성', '이제활성2']))
      expect((onUpdate.mock.calls.at(-1)?.[0] as CharacterPickerEntry[]).map((entry) => entry.name)).toEqual([
        '이제활성',
        '이제활성2',
      ])
    })

    it('콜드 캐시. 한 건도 확인하지 못한 채 끝나면 빈 목록은 최종 방출에서만 나간다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async () => ({
        ...basicProfile({ name: '비공개', level: 999 }),
        accessFlag: false,
      }))

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      // 중간에 []를 흘렸다면 화면이 **모두 조회할 수 없어요** 를 그렸을 자리다.
      expect(onUpdate).toHaveBeenCalledTimes(1)
      expect(onUpdate).toHaveBeenCalledWith([])
    })

    it('콜드 캐시. mockCharacter/basic이 access_flag: false를 반환한 캐릭터는 어떤 방출에도 등장하지 않는다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) =>
        ocid === 'ocid-1'
          ? basicProfile({ name: '활성캐릭', level: 200 })
          : { ...basicProfile({ name: '비공개', level: 999 }), accessFlag: false },
      )

      const onUpdate = jest.fn()
      await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

      // 방출이 여러 번이므로 **어떤 방출에도** 는 합집합으로 묻는다.
      const emittedOcids = new Set(
        onUpdate.mock.calls.flatMap(([entries]) => (entries as CharacterPickerEntry[]).map((entry) => entry.ocid)),
      )
      expect(emittedOcids).toEqual(new Set(['ocid-1']))
    })

    // 스트리밍이 되면서 `globalError` 가드가 비로소 실효를 갖는다. 실패가 먼저
    // 확정되면 뒤이어 성공한 형제도 흘리지 않는다(불완전한 목록이 **완성** 으로 오해되면 안 된다).
    it('콜드 캐시. 전역 실패(401)가 먼저 확정되면 뒤이은 성공도 흘리지 않고 그대로 던진다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 'ocid-1') throw new NexonAuthError('invalid')
        return basicProfile({ name: '정상캐릭', level: 100 })
      })

      const onUpdate = jest.fn()
      await expect(getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })).rejects.toMatchObject({
      failure: expect.any(NexonAuthError),
      apiKey: 'key-1',
    })
      expect(onUpdate).not.toHaveBeenCalled()
    })

    it('콜드 캐시. 전역 실패(429)가 먼저 확정되면 뒤이은 성공도 흘리지 않고 그대로 던진다', async () => {
      const characters = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]
      fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
      fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
        if (ocid === 'ocid-1') throw new NexonRateLimitError('rate limited')
        return basicProfile({ name: '정상캐릭', level: 100 })
      })

      const onUpdate = jest.fn()
      await expect(getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })).rejects.toMatchObject({
      failure: expect.any(NexonRateLimitError),
      apiKey: 'key-1',
    })
      expect(onUpdate).not.toHaveBeenCalled()
    })
  })

  it('정렬은 레벨 내림차순이고, 동레벨이면 대표 캐릭터 비교 로직(한글 우선)으로 2차 정렬한다', async () => {
    const characters = [mockCharacter('ocid-1', 'Alpha'), mockCharacter('ocid-2', '한글캐릭'), mockCharacter('ocid-3', '최고레벨')]
    fetchCharacterListMock.mockResolvedValue([account('acc-1', characters)])
    fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
      const byOcid: Record<string, ReturnType<typeof basicProfile>> = {
        'ocid-1': basicProfile({ name: 'Alpha', level: 200 }),
        'ocid-2': basicProfile({ name: '한글캐릭', level: 200 }),
        'ocid-3': basicProfile({ name: '최고레벨', level: 293 }),
      }
      return byOcid[ocid]
    })

    const onUpdate = jest.fn()
    await getCharacterPickerRoster(onUpdate, { accountId: 'acc-1' })

    const last = onUpdate.mock.calls.at(-1)?.[0] as Array<{ name: string }>
    expect(last.map((entry) => entry.name)).toEqual(['최고레벨', '한글캐릭', 'Alpha'])
  })
})

// 묻는 자리가 캐릭터 관리 화면 하나였다. 그 화면을 안 여는 사용자에게는 표식만 붙고 고칠 길이
// 영영 안 닿아, 동기화에서도 판정이 돌게 했다. 콜드 스타트는 이 경로를 반드시 지난다.
describe('동기화가 월드 리프를 짚는다', () => {
  const 옛ocid = 'stranded-ocid'
  const 스냅샷 = new Map([
    [
      옛ocid,
      {
        ocid: 옛ocid,
        name: '지내우시',
        world: '챌린저스2',
        worldKey: 'challengers_2',
        jobClass: '레테',
        level: 285,
        imageUrl: '',
        updatedAt: '2026-09-11T00:00:00.000Z',
      },
    ],
  ])

  const 새캐릭터: MapleCharacter = {
    ocid: 'new-ocid',
    name: '지내우시',
    world: '엘리시움',
    worldKey: 'elysium',
    jobClass: '레테',
    level: 285,
  }

  beforeEach(() => {
    useWorldLeapStore.getState().reset()
    getCharacterProfilesMock.mockResolvedValue(스냅샷)
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
    // 목록에서 빠진 ocid 를 따로 물으면 조회 불가라고 답한다(실제 응답은 200 + 전 필드 null).
    fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
      if (ocid === 옛ocid) throw new NexonNoCharacterError('캐릭터가 없습니다')
      return basicProfile({ name: '지내우시', level: 285 })
    })
  })

  it('목적지를 짚으면 그 후보를 세운다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1'), 새캐릭터])])

    await syncSchedules([옛ocid, 'ocid-1'])

    expect(useWorldLeapStore.getState().notices).toMatchObject([
      {
        kind: 'confirmed',
        from: { ocid: 옛ocid },
        to: { ocid: 'new-ocid' },
      },
    ])
  })

  // 닉네임을 바꾸고 리프한 것과 지운 것을 가를 수 없다. 그때는 `조회 불가` 표식만 남긴다.
  it('짝을 못 찾으면 묻지 않는다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])

    await syncSchedules([옛ocid, 'ocid-1'])

    expect(useWorldLeapStore.getState().notices).toEqual([])
  })

  // 메이플 ID 하나가 한 번에 여럿을 옮긴다. 하나씩 세우면 회차마다 모달이 다시 뜬다.
  it('한 회차에서 짚은 캐릭터를 모두 세운다', async () => {
    const 둘째 = { ...스냅샷.get(옛ocid)!, ocid: 'stranded-2', name: '낟낟', imageUrl: 'https://open.api.nexon.com/look/2' }
    getCharacterProfilesMock.mockResolvedValue(new Map([...스냅샷, [둘째.ocid, 둘째]]))
    fetchCharacterBasicMock.mockImplementation(async (_apiKey: string, ocid: string) => {
      if (ocid === 옛ocid || ocid === 둘째.ocid) throw new NexonNoCharacterError('캐릭터가 없습니다')
      return basicProfile({ name: '지내우시', level: 285 })
    })
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [새캐릭터, { ...새캐릭터, ocid: 'new-2', name: '낟낟' }])])

    // 이미 조회 불가로 적힌 캐릭터는 넥슨에 묻지 않아 먼저 판정된다. 그래도 추적 목록의 차례로 선다.
    const { markScheduleProbeUnavailable } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
    await markScheduleProbeUnavailable(둘째.ocid)

    await syncSchedules([옛ocid, 둘째.ocid])

    // 얼굴은 저장된 옛 캐릭터의 그림이다. 그림을 모르면 비운다.
    expect(useWorldLeapStore.getState().notices).toMatchObject([
      { from: { ocid: 옛ocid, imageUrl: null }, to: { ocid: 'new-ocid' } },
      { from: { ocid: 둘째.ocid, imageUrl: 둘째.imageUrl }, to: { ocid: 'new-2' } },
    ])
  })

  // **순서가 계약이다.** `persistUnavailable` 이 먼저 돌면 원장에 표식을 적어 프로브가 건너뛰고,
  // 그러면 목록에 없다는 것만으로 판정한 셈이 된다. 넥슨에게 실제로 묻고 나서 짚어야 한다.
  it('표식을 적기 전에 넥슨에게 직접 묻는다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1'), 새캐릭터])])

    await syncSchedules([옛ocid, 'ocid-1'])

    expect(fetchCharacterBasicMock).toHaveBeenCalledWith(자격('key-1'), 옛ocid, worldKeyOfApiName)
  })

  it('일반 월드에서 옮겨도 묻는다', async () => {
    getCharacterProfilesMock.mockResolvedValue(new Map([[옛ocid, { ...스냅샷.get(옛ocid)!, world: '베라', worldKey: 'bera' }]]))
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1'), 새캐릭터])])

    await syncSchedules([옛ocid, 'ocid-1'])

    expect(useWorldLeapStore.getState().notices).toMatchObject([{ kind: 'confirmed', to: { ocid: 'new-ocid' } }])
  })

  // 캐릭터 하나만 관리하다 리프하면 목록에 남는 추적 캐릭터가 없다. 그때 회차가 던지면 모든 탭이
  // 오류로 서고, 이 판정까지 못 와서 모달도 안 뜬다.
  it('추적 캐릭터가 전부 목록에서 빠져도 던지지 않고 묻는다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [새캐릭터])])

    await expect(syncSchedules([옛ocid])).resolves.toEqual([])

    expect(fetchSchedulerCharacterStateMock).not.toHaveBeenCalled()
    expect(useWorldLeapStore.getState().notices).toMatchObject([
      {
        kind: 'confirmed',
        from: { ocid: 옛ocid },
        to: { ocid: 'new-ocid' },
      },
    ])
  })

  // 판정의 입구가 추적 목록이다. 해제하면 그 ocid 가 후보에조차 안 든다.
  it('추적 목록에서 빠진 캐릭터는 안 묻는다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1'), 새캐릭터])])

    await syncSchedules(['ocid-1'])

    expect(useWorldLeapStore.getState().notices).toEqual([])
  })
})

// 모달을 안 거친 리프(새 캐릭터 직접 추가 + 옛 캐릭터 ✕)는 이름·직업으로 잇고, 방향은 `character/list`
// 응답에 있는가가 정한다. 그래서 그 응답을 받은 두 자리가 대조를 부른다.
describe('이름·직업으로 월드 리프를 잇는다', () => {
  const 목록 = [mockCharacter('ocid-1'), mockCharacter('ocid-2')]

  it('동기화 회차가 목록 전체를 넘긴다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [목록[0]!]), account('acc-2', [목록[1]!])])
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '캐릭터1', level: 200 }))

    await syncSchedules(['ocid-1'])

    expect(linkByNameAndJobMock).toHaveBeenCalledWith(목록, expect.any(Date))
  })

  it('캐릭터 관리 로스터 조회도 목록 전체를 넘긴다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', 목록)])
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '캐릭터1', level: 200 }))

    await getCharacterPickerRoster(jest.fn(), { accountId: 'acc-1' })

    expect(linkByNameAndJobMock).toHaveBeenCalledWith(목록, expect.any(Date))
  })

  // 뒷정리다. 연결을 못 남겨도 동기화 결과는 그대로 돌아와야 한다.
  it('대조가 던져도 동기화는 끝난다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [목록[0]!])])
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터1'))
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '캐릭터1', level: 200 }))
    linkByNameAndJobMock.mockRejectedValue(new Error('sqlite'))

    await expect(syncSchedules(['ocid-1'])).resolves.toHaveLength(1)
  })
})

// 다계정. 캐릭터는 그 캐릭터가 속한 넥슨 계정의 자격으로만 부를 수 있다. 한 계정의 실패로 다른 계정의 캐릭터가 멈추면 안 된다.
describe('넥슨 계정이 여럿', () => {
  const 메인 = 'account-login'
  const 부 = 'account-부'

  /** 로그인과 그 로그인에 귀속된 부계정 키 하나. 계정마다 메이플 ID 하나와 캐릭터를 둔다. */
  function 두계정(lists: { main: MapleCharacter[]; sub: MapleCharacter[] | Error }): void {
    getAuthConfigMock.mockResolvedValue({
      login: { type: 'login', id: 메인, session: '세션' },
      apiKeys: [{ type: 'key', id: 부, label: '', value: '부-키', loginId: 메인 }],
      mainKeyId: null,
    })
    fetchCharacterListMock.mockImplementation(async (credential: NexonCredential) => {
      if (credential.accountId === 메인) return [account('maple-메인', lists.main)]
      if (lists.sub instanceof Error) throw lists.sub
      return [account('maple-부', lists.sub)]
    })
  }

  async function ledgerOf(ocid: string) {
    const { getScheduleProbeLedger } = require('../../../storage/schedule-probe-ledger') as typeof import('../../../storage/schedule-probe-ledger')
    return getScheduleProbeLedger(ocid, new Date(NOW))
  }

  it('캐릭터마다 그 캐릭터가 사는 계정의 자격으로 스케줄러를 부른다', async () => {
    두계정({ main: [mockCharacter('o-메인')], sub: [mockCharacter('o-부')] })
    fetchSchedulerCharacterStateMock.mockImplementation(async (_credential: NexonCredential, ocid: string) => schedulerState(ocid))

    const results = await syncSchedules(['o-메인', 'o-부'])

    const accountOf = new Map(
      fetchSchedulerCharacterStateMock.mock.calls.map(([credential, ocid]: [NexonCredential, string]) => [ocid, credential.accountId]),
    )
    expect(accountOf).toEqual(new Map([['o-메인', 메인], ['o-부', 부]]))
    expect(results.map((result) => [result.ocid, result.error])).toEqual(
      expect.arrayContaining([['o-메인', null], ['o-부', null]]),
    )
  })

  // 목록을 못 받은 것이지 캐릭터가 사라진 것이 아니다. 조회 불가로 세우면 멀쩡한 캐릭터에 표식이 선다.
  it('한 계정의 목록을 못 받으면 그 계정의 캐릭터는 부르지 않고 캐시로 세운다. 실패에 그 키를 싣고 조회 불가로 적지 않는다', async () => {
    두계정({ main: [mockCharacter('o-메인')], sub: new NexonAuthError('401') })
    getNexonAccountIdsOfOcidsMock.mockResolvedValue(new Map([['o-부', 부]]))
    seedSchedule('o-부', { state: schedulerState('부캐'), syncedAt: '2026-07-10T00:00:00.000Z' })
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('메인캐'))

    const results = await syncSchedules(['o-메인', 'o-부'])

    expect(fetchSchedulerCharacterStateMock).toHaveBeenCalledTimes(1)
    expect(fetchCharacterBasicMock).not.toHaveBeenCalledWith(expect.anything(), 'o-부', expect.anything())
    expect(results.find((result) => result.ocid === 'o-부')).toMatchObject({
      characterName: '부캐',
      isStale: true,
      error: { kind: 'invalidApiKey', apiKey: '부-키' },
    })
    expect(results.find((result) => result.ocid === 'o-메인')?.error).toBeNull()
    expect((await ledgerOf('o-부')).unavailable).toBe(false)
  })

  it('모든 계정의 목록을 못 받으면 첫 계정의 실패를 그 키와 함께 던진다', async () => {
    getAuthConfigMock.mockResolvedValue({
      login: null,
      apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key-1', loginId: null }],
      mainKeyId: 'account-key',
    })
    fetchCharacterListMock.mockRejectedValue(new NexonAuthError('401'))

    await expect(syncSchedules(['o-1'])).rejects.toMatchObject({ failure: expect.any(NexonAuthError), apiKey: 'key-1' })
  })

  // 자격 전체가 막혔는지 보는 첫 호출은 계정마다다. 부계정 키가 막혀도 메인 계정은 그대로 부른다.
  it('한 계정의 키가 막히면 그 계정의 나머지만 폴백하고 다른 계정은 부른다', async () => {
    두계정({ main: [mockCharacter('o-메인1'), mockCharacter('o-메인2')], sub: [mockCharacter('o-부1'), mockCharacter('o-부2')] })
    fetchSchedulerCharacterStateMock.mockImplementation(async (credential: NexonCredential, ocid: string) => {
      if (credential.accountId === 부) throw new NexonAuthError('401')
      return schedulerState(ocid)
    })

    const results = await syncSchedules(['o-메인1', 'o-메인2', 'o-부1', 'o-부2'])

    const subCalls = fetchSchedulerCharacterStateMock.mock.calls.filter(([credential]: [NexonCredential]) => credential.accountId === 부)
    expect(subCalls).toHaveLength(1)
    expect(results.filter((result) => result.error === null).map((result) => result.ocid).sort()).toEqual(['o-메인1', 'o-메인2'])
    expect(results.filter((result) => result.error?.kind === 'invalidApiKey')).toHaveLength(2)
  })

  // 지운 키의 계정에 남은 캐릭터다. 다른 계정의 자격으로 부르면 조회 불가가 된다.
  it('계정은 알지만 부를 자격이 없는 캐릭터는 묻지 않고 조회 불가로도 적지 않는다', async () => {
    두계정({ main: [mockCharacter('o-메인')], sub: [] })
    getNexonAccountIdsOfOcidsMock.mockResolvedValue(new Map([['o-지운', 'account-지운-키']]))
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('메인캐'))

    await syncSchedules(['o-메인', 'o-지운'])

    expect(fetchCharacterBasicMock).not.toHaveBeenCalledWith(expect.anything(), 'o-지운', expect.anything())
    expect((await ledgerOf('o-지운')).unavailable).toBe(false)
  })

  it('목록 밖 추적 캐릭터는 그 캐릭터가 속한 계정의 자격으로 묻는다', async () => {
    두계정({ main: [mockCharacter('o-메인')], sub: [mockCharacter('o-부')] })
    getNexonAccountIdsOfOcidsMock.mockResolvedValue(new Map([['o-리프', 부]]))
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터'))
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '리프', level: 200 }))

    await syncSchedules(['o-메인', 'o-부', 'o-리프'])

    expect(fetchCharacterBasicMock).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: 부 }),
      'o-리프',
      expect.anything(),
    )
  })
})

// 같은 월드라도 메이플 ID 가 다르면 따로 센다. 옛 원장은 그 월드에 추적 캐릭터가 있는 메이플 ID 마다 베낀다.
describe('월드 공유 원장 나누기', () => {
  it('모든 계정의 목록을 받은 회차가 추적 캐릭터의 메이플 ID 와 월드로 옛 원장을 나눈다', async () => {
    fetchCharacterListMock.mockResolvedValue([account('maple-1', [mockCharacter('o-1')]), account('maple-2', [mockCharacter('o-2')])])
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터'))

    await syncSchedules(['o-1', 'o-2'])

    expect(splitWorldSharedProgressMock).toHaveBeenCalledWith([
      { accountId: 'maple-1', worldKey: 'bera' },
      { accountId: 'maple-2', worldKey: 'bera' },
    ])
  })

  // 목록을 못 받은 계정의 메이플 ID 는 옛 원장을 받지 못한다. 나누기는 한 번만 돌아 그 기회가 사라진다.
  it('목록을 못 받은 계정의 추적 캐릭터가 있으면 나누지 않고 다음 회차로 미룬다', async () => {
    getAuthConfigMock.mockResolvedValue({
      login: { type: 'login', id: 'account-login', session: '세션' },
      apiKeys: [{ type: 'key', id: 'account-부', label: '', value: '부-키', loginId: 'account-login' }],
      mainKeyId: null,
    })
    fetchCharacterListMock.mockImplementation(async (credential: NexonCredential) => {
      if (credential.accountId === 'account-부') throw new NexonAuthError('401')
      return [account('maple-1', [mockCharacter('o-1')])]
    })
    getNexonAccountIdsOfOcidsMock.mockResolvedValue(new Map([['o-부', 'account-부']]))
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('캐릭터'))

    await syncSchedules(['o-1', 'o-부'])

    expect(splitWorldSharedProgressMock).not.toHaveBeenCalled()
  })
})

describe('getCharacterPickerRoster: 넥슨 계정이 여럿', () => {
  it('고른 메이플 ID 가 속한 넥슨 계정의 자격으로 그 캐릭터를 부른다', async () => {
    getAuthConfigMock.mockResolvedValue({
      login: { type: 'login', id: 'account-login', session: '세션' },
      apiKeys: [{ type: 'key', id: 'account-부', label: '', value: '부-키', loginId: 'account-login' }],
      mainKeyId: null,
    })
    fetchCharacterListMock.mockImplementation(async (credential: NexonCredential) =>
      credential.accountId === 'account-부'
        ? [account('maple-부', [mockCharacter('o-부')])]
        : [account('maple-메인', [mockCharacter('o-메인')])],
    )
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '부캐', level: 200 }))
    fetchSchedulerCharacterStateMock.mockResolvedValue(schedulerState('부캐'))

    await getCharacterPickerRoster(jest.fn(), { accountId: 'maple-부' })

    expect(fetchCharacterBasicMock).toHaveBeenCalledWith(expect.objectContaining({ accountId: 'account-부' }), 'o-부', expect.anything())
  })

  it('고른 메이플 ID 가 목록을 못 받은 계정에 있으면 그 키의 실패를 던진다', async () => {
    getAuthConfigMock.mockResolvedValue({
      login: { type: 'login', id: 'account-login', session: '세션' },
      apiKeys: [{ type: 'key', id: 'account-부', label: '', value: '부-키', loginId: 'account-login' }],
      mainKeyId: null,
    })
    fetchCharacterListMock.mockImplementation(async (credential: NexonCredential) => {
      if (credential.accountId === 'account-부') throw new NexonRateLimitError('429')
      return [account('maple-메인', [mockCharacter('o-메인')])]
    })

    await expect(getCharacterPickerRoster(jest.fn(), { accountId: 'maple-부' })).rejects.toMatchObject({
      failure: expect.any(NexonRateLimitError),
      apiKey: '부-키',
    })
  })
})

// 이번 응답이 담아 보낸 보스만이 넥슨이 미완료라고 말한 보스다. 처치 기록을 지우는 판단이 이 값을 본다.
describe('이번 응답이 담아 보낸 보스(reportedBossKeys)', () => {
  function boss(bossKey: string, cycle: 'weekly' | 'monthly'): SchedulerCharacterState['bossContents'][number] {
    return { bossKey, apiName: bossKey, difficulty: 'hard', cycle, isRegistered: true, isComplete: false, ownComplete: false }
  }

  beforeEach(() => {
    fetchCharacterListMock.mockResolvedValue([account('acc-1', [mockCharacter('ocid-1')])])
    fetchCharacterBasicMock.mockResolvedValue(basicProfile({ name: '캐릭터1', level: 200 }))
  })

  it('병합이 캐시에서 되살린 보스는 담지 않는다', async () => {
    fetchSchedulerCharacterStateMock.mockResolvedValue({
      ...schedulerState('캐릭터1'),
      bossContents: [boss('lotus', 'weekly'), boss('black_mage', 'monthly')],
    })
    mergeSchedulerStateMock.mockImplementation((input: { fresh: SchedulerCharacterState }) => ({
      characterState: { ...input.fresh, bossContents: [...input.fresh.bossContents, boss('will', 'weekly')] },
      worldLedgerUpdates: {},
      accountLedgerUpdates: {},
    }))

    const [result] = await syncSchedules(['ocid-1'])

    expect(result.state?.bossContents.map((content) => content.bossKey)).toEqual(['lotus', 'black_mage', 'will'])
    expect(result.reportedBossKeys).toEqual(['lotus', 'black_mage'])
  })

  // 접속하지 않은 캐릭터의 응답은 주간 보스부터 빠지고 월간 보스가 미완료로 남는다. 안 잡았다는 사실이 아니다.
  it('주간 보스가 하나도 없는 응답의 보스는 담지 않는다', async () => {
    fetchSchedulerCharacterStateMock.mockResolvedValue({
      ...schedulerState('캐릭터1'),
      bossContents: [boss('black_mage', 'monthly')],
      isWeeklyBossStale: true,
      isMonthlyBossStale: true,
    })

    const [result] = await syncSchedules(['ocid-1'])

    expect(result.reportedBossKeys).toEqual([])
  })
})
