import type { MapleAccount } from '../../../types'
import { initialAppEntryState } from '../store'

jest.mock('../../../storage/api-key', () => ({
  getAuthConfig: jest.fn(),
}))
const { getAuthConfig: getAuthConfigMock } = jest.requireMock('../../../storage/api-key') as Record<string, jest.Mock>

// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({ ...jest.requireActual('../../manual-save/run'), runManualSave: jest.fn() }))
const { runManualSave: runManualSaveMock } = jest.requireMock('../../manual-save/run') as Record<string, jest.Mock>

jest.mock('../../../storage/character-selection', () => ({
  getTrackedCharacterOcids: jest.fn(),
  getRepresentativeCharacter: jest.fn(),
  setCharacterSelection: jest.fn(),
}))
const { getTrackedCharacterOcids: getTrackedCharacterOcidsMock, setCharacterSelection: setCharacterSelectionMock } = jest.requireMock('../../../storage/character-selection') as Record<string, jest.Mock>

jest.mock('../../tracking-mode/store', () => ({
  useTrackingModeStore: {
    getState: () => {
      mockTrackingModeRef = mockTrackingModeRef ?? { current: 'auto' }
      return { mode: mockTrackingModeRef.current }
    },
  },
}))

jest.mock('../../tracking-mode/seed', () => ({
  readManualSeeds: jest.fn(),
  writeManualSeeds: jest.fn(),
}))
const { readManualSeeds: readManualSeedsMock, writeManualSeeds: writeManualSeedsMock } = jest.requireMock('../../tracking-mode/seed') as Record<string, jest.Mock>

jest.mock('../../../storage/mvp-grade-prefs', () => ({
  getMvpOnboardingPending: jest.fn(),
  setMvpOnboardingPending: jest.fn(),
}))
const { getMvpOnboardingPending: getMvpOnboardingPendingMock, setMvpOnboardingPending: setMvpOnboardingPendingMock } =
  jest.requireMock('../../../storage/mvp-grade-prefs') as Record<string, jest.Mock>

jest.mock('../../mvp-grade/onboarding', () => ({ needsMvpOnboarding: jest.fn() }))
const { needsMvpOnboarding: needsMvpOnboardingMock } = jest.requireMock('../../mvp-grade/onboarding') as Record<string, jest.Mock>

jest.mock('../../../storage/data-start-date', () => ({
  getDataStartDate: jest.fn(),
  getDataStartOnboardingPending: jest.fn(),
  setDataStartOnboardingPending: jest.fn(),
}))
const {
  getDataStartDate: getDataStartDateMock,
  getDataStartOnboardingPending: getDataStartPendingMock,
  setDataStartOnboardingPending: setDataStartPendingMock,
} = jest.requireMock('../../../storage/data-start-date') as Record<string, jest.Mock>

jest.mock('../../data-start-date/store', () => ({
  useDataStartDateStore: { getState: () => ({ apply: mockApplyDataStart }) },
}))
var mockApplyDataStart = jest.fn()

import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { useAppEntryStore } from '../store'

// 팩토리가 **모듈 평가보다 먼저** 불릴 수 있어(스토어를 import 하는 순간) `var` 로 올리고
// 읽는 자리에서 채운다.
var mockTrackingModeRef: { current: 'auto' | 'manual' } = { current: 'auto' }

function account(accountId: string): MapleAccount {
  return {
    accountId,
    characters: [
      {
        ocid: `ocid-${accountId}`,
        name: `캐릭터-${accountId}`,
        world: '베라',
        worldKey: 'bera',
        jobClass: '렌',
        level: 200,
      },
    ],
  }
}

beforeEach(() => {
  useAppEntryStore.setState(initialAppEntryState)
  // `afterEach` 의 `resetAllMocks` 가 구현을 지운다.
  runManualSaveMock.mockImplementation(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession))
  setCharacterSelectionMock.mockResolvedValue(undefined)
  readManualSeedsMock.mockResolvedValue({ seeds: [], unseeded: 0 })
  writeManualSeedsMock.mockResolvedValue(undefined)
  mockTrackingModeRef.current = 'auto'
  // 기본값 = 앱이 열리는 상태
  getAuthConfigMock.mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key', id: 'account-key', label: '', value: 'key-1', loginId: null }] })
  getTrackedCharacterOcidsMock.mockResolvedValue(['ocid-acc-1'])
  getMvpOnboardingPendingMock.mockResolvedValue(false)
  setMvpOnboardingPendingMock.mockResolvedValue(undefined)
  needsMvpOnboardingMock.mockResolvedValue(false)
  // 다른 기기나 웹에서 이미 고른 사람이 기본이다. 이 단계를 묻는 경우는 값이 없는 경우로 따로 적는다.
  getDataStartDateMock.mockResolvedValue('2025-05-29')
  getDataStartPendingMock.mockResolvedValue(false)
  setDataStartPendingMock.mockResolvedValue(undefined)
  mockApplyDataStart = jest.fn(async () => undefined)
})

afterEach(() => {
  jest.resetAllMocks()
  queryClient.clear()
})

// 끝내지 않은 설정은 그 지점부터 이어간다. 전에는 키 하나만 보고 곧바로 앱을 열어, 캐릭터를
// 고르지 않은 채 빈 메인으로 떨어졌다.
describe('useAppEntryStore.resolveFromStorage', () => {
  it('키와 목록이 다 있으면 ready 다', async () => {
    await useAppEntryStore.getState().resolveFromStorage()

    expect(useAppEntryStore.getState().stage).toBe('ready')
    expect(useAppEntryStore.getState().resumeTo).toBeNull()
  })

  // 온보딩은 뒤로 갈 수 있는 한 스택이다. 부팅이 그 단계까지 스택을 다시 놓게 남긴다.
  it('온보딩 중간이면 그 단계까지 스택을 다시 놓으라고 남기고, 받은 쪽이 지운다', async () => {
    getTrackedCharacterOcidsMock.mockResolvedValue(null)

    await useAppEntryStore.getState().resolveFromStorage()
    expect(useAppEntryStore.getState().resumeTo).toBe('characterSetup')

    useAppEntryStore.getState().consumeResume()
    expect(useAppEntryStore.getState().resumeTo).toBeNull()
  })

  it('MVP 화면에서 꺼졌으면 mvpGrade 로 이어간다', async () => {
    getMvpOnboardingPendingMock.mockResolvedValue(true)

    await useAppEntryStore.getState().resolveFromStorage()

    expect(useAppEntryStore.getState()).toMatchObject({ stage: 'mvpGrade', resumeTo: 'mvpGrade' })
  })
})

// 대조할 계정 식별자가 없으므로 **같은 목적을 같은 응답으로** 세운다. 막는 것은 "남의 계정 키로
// 이전 계정의 추적 목록을 그대로 쓰는 것" 하나다.
describe('useAppEntryStore.resolveAfterSignIn', () => {
  it('저장된 값이 그대로면 곧바로 ready 로 간다', async () => {
    getTrackedCharacterOcidsMock.mockResolvedValue(['ocid-acc-1'])

    await useAppEntryStore.getState().resolveAfterSignIn([account('acc-1'), account('acc-2')])

    expect(useAppEntryStore.getState().stage).toBe('ready')
  })

  it('추적 캐릭터가 비어 있으면 characterSetup 으로 재개한다', async () => {
    getTrackedCharacterOcidsMock.mockResolvedValue([])

    await useAppEntryStore.getState().resolveAfterSignIn([account('acc-1')])

    expect(useAppEntryStore.getState().stage).toBe('characterSetup')
  })

  // 계정을 넘어 고르는 것이 이 설계의 본론이라, 겹치는 ocid 가 **어느 계정에** 있는지는 묻지 않는다.
  it('겹치는 ocid가 응답의 다른 계정에 있어도 재개한다', async () => {
    getTrackedCharacterOcidsMock.mockResolvedValue(['ocid-acc-3', '없는-ocid'])

    await useAppEntryStore.getState().resolveAfterSignIn([account('acc-1'), account('acc-3')])

    expect(useAppEntryStore.getState().stage).toBe('ready')
  })

  it('하나도 없으면 재개하지 않고 characterSetup 으로 보낸다', async () => {
    getTrackedCharacterOcidsMock.mockResolvedValue(['ocid-acc-1'])

    await useAppEntryStore.getState().resolveAfterSignIn([account('acc-9')])

    expect(useAppEntryStore.getState().stage).toBe('characterSetup')
  })

  // 이 가드가 지키는 것은 "지킬 목록" 이다. 목록이 없으면 판정 대상 자체가 없고, 글자 그대로
  // "하나도 없으면 캐릭터 설정"을 적용하면 **처음 키를 넣는 신규 사용자**도 같은 자리로 간다.
  // 결과는 같지만 근거가 다르므로 대조 자체를 건너뛴다.
  it('추적 목록이 없으면(신규 사용자) 대조하지 않고 파생 표 그대로 간다', async () => {
    getTrackedCharacterOcidsMock.mockResolvedValue(null)

    await useAppEntryStore.getState().resolveAfterSignIn([account('acc-1')])

    expect(useAppEntryStore.getState().stage).toBe('characterSetup')
  })

  // 로그인 직후라 키는 이미 저장돼 있다. 그래도 파생이 signIn 을 돌려주면 갈 곳이 없어지므로
  // 방어적으로 캐릭터 설정에 떨어뜨린다.
  it('파생이 signIn 을 돌려줘도 로그인으로 되돌리지 않는다', async () => {
    getAuthConfigMock.mockResolvedValue(null)

    await useAppEntryStore.getState().resolveAfterSignIn([account('acc-1')])

    expect(useAppEntryStore.getState().stage).toBe('characterSetup')
  })
})

// manual 로 이 단계에 들어오는 길은 캐시 데이터(general) 삭제다. trackedCharacters 만 지워지고
// trackingMode 는 남아, 다음 부팅에 manual 인 채로 여기 도착한다. 분기를 지우면 그 사용자의
// 체크리스트가 빈 채로 완료된다.
describe('useAppEntryStore.completeCharacterSetup', () => {
  it('추적 캐릭터와 대표를 저장하고, auto 모드면 넥슨에서 읽지 않고 바로 ready 로 전이한다', async () => {
    mockTrackingModeRef.current = 'auto'

    await useAppEntryStore.getState().completeCharacterSetup(['ocid-a', 'ocid-b'], 'ocid-b')

    expect(setCharacterSelectionMock).toHaveBeenCalledWith(['ocid-a', 'ocid-b'], 'ocid-b', mockSession)
    expect(readManualSeedsMock).not.toHaveBeenCalled()
    expect(useAppEntryStore.getState().stage).toBe('ready')
  })

  it('manual 모드면 고른 ocid 목록을 한 번에 넘겨 읽고, 읽은 목록을 추적 목록과 같은 저장에 쓴 뒤 ready 로 전이한다', async () => {
    mockTrackingModeRef.current = 'manual'
    const seeds = [{ ocid: 'ocid-a', items: [] }]
    readManualSeedsMock.mockResolvedValue({ seeds, unseeded: 1 })

    await useAppEntryStore.getState().completeCharacterSetup(['ocid-a', 'ocid-b'], null)

    expect(readManualSeedsMock).toHaveBeenCalledWith(['ocid-a', 'ocid-b'])
    expect(setCharacterSelectionMock).toHaveBeenCalledWith(['ocid-a', 'ocid-b'], null, mockSession)
    expect(writeManualSeedsMock).toHaveBeenCalledWith(seeds, mockSession)
    expect(useAppEntryStore.getState().stage).toBe('ready')
  })

  // 저장이 서버의 답을 기다리는 동안 기기의 다른 쓰기가 기다린다. 넥슨에서 읽는 일을 그 안에 두지 않는다.
  it('manual 모드에서 넥슨에서 읽는 일은 저장보다 앞이다', async () => {
    mockTrackingModeRef.current = 'manual'
    const callOrder: string[] = []
    readManualSeedsMock.mockImplementation(async () => {
      callOrder.push('read')
      return { seeds: [], unseeded: 0 }
    })
    setCharacterSelectionMock.mockImplementation(async () => {
      callOrder.push('setSelection')
    })
    writeManualSeedsMock.mockImplementation(async () => {
      callOrder.push('write')
    })

    await useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null)

    expect(callOrder).toEqual(['read', 'setSelection', 'write'])
  })

  // 화면이 대기 표시를 CTA 스피너에서 전체 화면으로 바꾸는 신호다. 읽기가 **시작될 때** 와야
  // 하고, 끝난 뒤에 오면 전체 화면 스피너가 한 프레임도 안 보인다.
  it('manual 모드면 넥슨에서 읽기 전에 onSeedStart 를 부른다', async () => {
    mockTrackingModeRef.current = 'manual'
    const callOrder: string[] = []
    readManualSeedsMock.mockImplementation(async () => {
      callOrder.push('read')
      return { seeds: [], unseeded: 0 }
    })

    await useAppEntryStore
      .getState()
      .completeCharacterSetup(['ocid-a'], null, () => callOrder.push('onSeedStart'))

    expect(callOrder).toEqual(['onSeedStart', 'read'])
  })

  // auto 모드는 읽을 것이 없어 대기가 CTA 스피너 한 단으로 끝난다. 부르면 전체 화면 스피너가
  // 할 일도 없이 한 번 번쩍인다.
  it('auto 모드면 onSeedStart 를 안 부른다', async () => {
    mockTrackingModeRef.current = 'auto'
    const onSeedStart = jest.fn()

    await useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null, onSeedStart)

    expect(onSeedStart).not.toHaveBeenCalled()
  })

  // 캐릭터 설정 화면이 이미 빈 목록을 캐시에 읽어 두었다. 그 캐시는 다시 읽지 않으므로, 덮지 않으면 앱이 열려도
  // today 가 `추적 중인 캐릭터가 없습니다` 에 머문다.
  it('앱을 열기 전에 추적 목록 캐시를 고른 목록으로 덮는다', async () => {
    queryClient.setQueryData(queryKeys.trackedOcids(), null)
    let cachedWhenOpened: unknown
    const unsubscribe = useAppEntryStore.subscribe((state) => {
      if (state.stage === 'ready') cachedWhenOpened = queryClient.getQueryData(queryKeys.trackedOcids())
    })

    await useAppEntryStore.getState().completeCharacterSetup(['ocid-a', 'ocid-b'], null)
    unsubscribe()

    expect(cachedWhenOpened).toEqual(['ocid-a', 'ocid-b'])
  })
})

describe('MVP 등급 온보딩', () => {
  it('등급을 물을 메이플 ID 가 있으면 캐릭터 설정 뒤 mvpGrade 로 가고 표시를 적는다', async () => {
    needsMvpOnboardingMock.mockResolvedValue(true)

    await expect(useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null)).resolves.toBe('mvpGrade')

    expect(setMvpOnboardingPendingMock).toHaveBeenCalledWith(true)
    expect(useAppEntryStore.getState().stage).toBe('mvpGrade')
  })

  // MVP 화면에서 로그인까지 뒤로 가 다른 키로 캐릭터를 다시 고르면 물을 ID 가 없을 수 있다. 앞서 적은 표시가 남으면
  // 다음 부팅이 열린 앱 대신 MVP 화면을 세운다.
  it('물을 ID 가 없으면 곧장 ready 이고, 앞서 적은 표시가 있으면 지운다', async () => {
    await expect(useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null)).resolves.toBe('ready')

    expect(setMvpOnboardingPendingMock).not.toHaveBeenCalledWith(true)
    expect(setMvpOnboardingPendingMock).toHaveBeenCalledWith(false)
    expect(useAppEntryStore.getState().stage).toBe('ready')
  })

  it('시작하기를 마치면 표시를 지우고 앱을 연다', async () => {
    useAppEntryStore.setState({ stage: 'mvpGrade' })

    await useAppEntryStore.getState().finishMvpOnboarding()

    expect(setMvpOnboardingPendingMock).toHaveBeenCalledWith(false)
    expect(useAppEntryStore.getState().stage).toBe('ready')
  })
})

/**
 * 기록 시작일 단계는 온보딩의 마지막이다. MVP 등급 단계 뒤에 서고, MVP 를 건너뛰면 캐릭터 설정 바로 뒤에 선다. 로그인 뒤 받기에서
 * 서버 값이 온 사람(다른 기기나 웹에서 이미 고른 사람)에게는 묻지 않는다.
 */
describe('기록 시작일 온보딩', () => {
  it('MVP 를 건너뛰고 값이 없으면 캐릭터 설정 뒤 dataStartDate 로 가고 표시를 적는다', async () => {
    getDataStartDateMock.mockResolvedValue(null)

    await expect(useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null)).resolves.toBe('dataStartDate')

    expect(setDataStartPendingMock).toHaveBeenCalledWith(true)
    expect(useAppEntryStore.getState().stage).toBe('dataStartDate')
  })

  it('서버 값이 온 사람은 묻지 않고 앞 단계가 앱을 연다', async () => {
    await expect(useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null)).resolves.toBe('ready')

    needsMvpOnboardingMock.mockResolvedValue(true)
    await useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null)
    // MVP 확인 버튼은 마지막 단계일 때만 `시작하기` 다.
    expect(useAppEntryStore.getState().asksDataStartDate).toBe(false)
    await expect(useAppEntryStore.getState().finishMvpOnboarding()).resolves.toBe('ready')
    expect(setDataStartPendingMock).not.toHaveBeenCalledWith(true)
  })

  // MVP 등급은 이미 저장했으므로, 이 단계에서 앱이 꺼지면 다시 켤 때 이 단계부터 선다.
  it('값이 없으면 MVP 확인 뒤 표시를 바꿔 적고 dataStartDate 로 간다', async () => {
    getDataStartDateMock.mockResolvedValue(null)
    needsMvpOnboardingMock.mockResolvedValue(true)
    await useAppEntryStore.getState().completeCharacterSetup(['ocid-a'], null)
    expect(useAppEntryStore.getState().asksDataStartDate).toBe(true)

    await expect(useAppEntryStore.getState().finishMvpOnboarding()).resolves.toBe('dataStartDate')

    expect(setDataStartPendingMock).toHaveBeenCalledWith(true)
    expect(setMvpOnboardingPendingMock).toHaveBeenLastCalledWith(false)
    expect(useAppEntryStore.getState().stage).toBe('dataStartDate')
  })

  it('고른 날을 적고 표시를 지운 뒤 앱을 연다', async () => {
    useAppEntryStore.setState({ stage: 'dataStartDate' })

    await useAppEntryStore.getState().finishDataStartOnboarding('2026-11-24')

    expect(mockApplyDataStart).toHaveBeenCalledWith('2026-11-24', expect.any(Date))
    expect(setDataStartPendingMock).toHaveBeenCalledWith(false)
    expect(useAppEntryStore.getState().stage).toBe('ready')
  })

  it('이 단계에서 꺼졌으면 이 단계로 이어간다', async () => {
    getDataStartPendingMock.mockResolvedValue(true)

    await useAppEntryStore.getState().resolveFromStorage()

    expect(useAppEntryStore.getState()).toMatchObject({ stage: 'dataStartDate', resumeTo: 'dataStartDate' })
  })
})

describe('useAppEntryStore.reset', () => {
  it('어느 단계에 있든 로그인으로 되돌린다', () => {
    useAppEntryStore.setState({ stage: 'ready' })

    useAppEntryStore.getState().reset()

    expect(useAppEntryStore.getState().stage).toBe('signIn')
  })
})
