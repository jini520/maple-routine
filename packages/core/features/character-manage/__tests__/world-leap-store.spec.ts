// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))

jest.mock('../../../storage/character-selection', () => ({
  replaceTrackedCharacter: jest.fn(),
  removeTrackedCharacter: jest.fn(),
  getRepresentativeCharacter: jest.fn(),
}))
const {
  replaceTrackedCharacter: replaceTrackedCharacterMock,
  removeTrackedCharacter: removeTrackedCharacterMock,
  getRepresentativeCharacter: getRepresentativeCharacterMock,
} = jest.requireMock('../../../storage/character-selection') as Record<string, jest.Mock>

jest.mock('../../../storage/manual-tracked-content', () => ({ setManualTrackedContent: jest.fn() }))
const { setManualTrackedContent: setManualTrackedContentMock } = jest.requireMock('../../../storage/manual-tracked-content') as Record<
  string,
  jest.Mock
>

jest.mock('../../boss-profit/world-leap-link', () => ({ linkWorldLeap: jest.fn() }))
const { linkWorldLeap: linkWorldLeapMock } = jest.requireMock('../../boss-profit/world-leap-link') as Record<
  string,
  jest.Mock
>

import { useCharacterSelectionStore } from '../../character-selection/store'
import { resetWorldLeapStoreForTests, useWorldLeapStore } from '../world-leap-store'
import type { WorldLeapNotice } from '../world-leap'

const 옛것 = { ocid: 'old', name: '지내우시', world: '챌린저스2', worldKey: 'challengers_2', jobClass: '레테', level: 285 }

const 짚음: WorldLeapNotice = {
  kind: 'confirmed',
  from: 옛것,
  to: { ocid: 'new', name: '지내우시', world: '엘리시움', worldKey: 'elysium', jobClass: '레테', level: 285 },
}

const 모름: WorldLeapNotice = { kind: 'unknown', from: 옛것 }

/** 옮겨간 캐릭터를 이미 관리 중이다. 할 일이 교체가 아니라 옛 것 해제다. */
const 이미관리중: WorldLeapNotice = { ...짚음, kind: 'alreadyTracked' }

beforeEach(() => {
  replaceTrackedCharacterMock.mockReset().mockResolvedValue(undefined)
  removeTrackedCharacterMock.mockReset().mockResolvedValue(undefined)
  linkWorldLeapMock.mockReset().mockResolvedValue(undefined)
  setManualTrackedContentMock.mockReset().mockResolvedValue(undefined)
  getRepresentativeCharacterMock.mockReset().mockResolvedValue(null)
  resetWorldLeapStoreForTests()
  useCharacterSelectionStore.setState({
    selectedOcidByPage: { content: null, boss: null },
    representativeOcid: null,
    isRepresentativeHydrated: false,
  })
})

// 한 계정이 통째로 이전하면 후보가 여럿이다. 모달을 쌓으면 사용자가 같은 질문에 연달아 답한다.
it('이미 하나를 들고 있으면 둘째를 안 받는다', () => {
  const 둘째: WorldLeapNotice = { ...짚음, from: { ...옛것, ocid: 'old-2' } }
  useWorldLeapStore.getState().noticeWorldLeap(짚음)
  useWorldLeapStore.getState().noticeWorldLeap(둘째)
  expect(useWorldLeapStore.getState().notice?.from.ocid).toBe('old')
})

// 화면을 오갈 때마다 로스터가 다시 돌아 같은 캐릭터를 또 짚는다. 캐릭터 관리로 보낸 직후가
// 특히 그렇다 - 그 화면에 닿는 순간 로스터가 돌아 방금 보낸 화면을 같은 모달이 덮는다.
it('나중에 를 누른 것은 이 실행 동안 다시 안 묻는다', () => {
  useWorldLeapStore.getState().noticeWorldLeap(짚음)
  useWorldLeapStore.getState().dismiss()
  useWorldLeapStore.getState().noticeWorldLeap(짚음)
  expect(useWorldLeapStore.getState().notice).toBeNull()
})

it('변경을 누르면 추적 목록의 ocid 를 갈아끼우고 모달을 닫는다', async () => {
  useWorldLeapStore.getState().noticeWorldLeap(짚음)
  await useWorldLeapStore.getState().confirm()

  expect(replaceTrackedCharacterMock).toHaveBeenCalledWith('old', 'new', mockSession)
  expect(useWorldLeapStore.getState().notice).toBeNull()
})

// 모달이 화면 밖으로 나가 초안에 손이 안 닿는다. 초안이 이 값을 구독해 자기 목록도 옮긴다.
it('갈아끼운 자리를 남겨 초안이 따라올 수 있게 한다', async () => {
  useWorldLeapStore.getState().noticeWorldLeap(짚음)
  await useWorldLeapStore.getState().confirm()

  expect(useWorldLeapStore.getState().resolved).toEqual({ from: 'old', to: 'new' })
})

// 대표를 옮길지는 `replaceTrackedCharacter` 가 저장소 안에서 정한다. today 가 구독하는 선택 스토어가
// 그 결과를 따라와야 한다. 안 따라오면 옛 ocid 가 목록에 없어 대표 자리가 첫 번째로 떨어진다.
it('대표였던 캐릭터를 갈아끼우면 선택 스토어가 새 ocid 를 든다', async () => {
  useCharacterSelectionStore.setState({ representativeOcid: 'old', isRepresentativeHydrated: true })
  replaceTrackedCharacterMock.mockResolvedValue(['new'])
  getRepresentativeCharacterMock.mockResolvedValue('new')
  useWorldLeapStore.getState().noticeWorldLeap(짚음)

  await useWorldLeapStore.getState().confirm()

  expect(useCharacterSelectionStore.getState().representativeOcid).toBe('new')
})

it('할 일이 없었으면 대표를 다시 읽지 않는다', async () => {
  replaceTrackedCharacterMock.mockResolvedValue(null)
  useWorldLeapStore.getState().noticeWorldLeap(짚음)

  await useWorldLeapStore.getState().confirm()

  expect(getRepresentativeCharacterMock).not.toHaveBeenCalled()
})

// 옮겨간 캐릭터가 이미 목록에 있으므로 더할 것이 없다. 남은 것은 조회할 수 없는 옛 ocid 뿐이다.
describe('옮겨간 캐릭터를 이미 관리 중일 때', () => {
  it('목록에서 빼기 를 누르면 그 ocid 만 빼고 모달을 닫는다', async () => {
    removeTrackedCharacterMock.mockResolvedValue(['new'])
    useWorldLeapStore.getState().noticeWorldLeap(이미관리중)

    await expect(useWorldLeapStore.getState().confirm()).resolves.toEqual(['new'])
    expect(removeTrackedCharacterMock).toHaveBeenCalledWith('old', mockSession)
    expect(replaceTrackedCharacterMock).not.toHaveBeenCalled()
    expect(useWorldLeapStore.getState().notice).toBeNull()
  })

  // 목록 저장이 목록에 없는 대표를 지운다. 선택 스토어도 그 빈 값을 따라온다.
  it('대표였던 것을 빼면 선택 스토어의 대표도 빈다', async () => {
    useCharacterSelectionStore.setState({ representativeOcid: 'old', isRepresentativeHydrated: true })
    removeTrackedCharacterMock.mockResolvedValue(['new'])
    getRepresentativeCharacterMock.mockResolvedValue(null)
    useWorldLeapStore.getState().noticeWorldLeap(이미관리중)

    await useWorldLeapStore.getState().confirm()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBeNull()
  })

  it('뺀 자리를 남겨 초안이 따라올 수 있게 한다', async () => {
    useWorldLeapStore.getState().noticeWorldLeap(이미관리중)
    await useWorldLeapStore.getState().confirm()

    expect(useWorldLeapStore.getState().resolved).toEqual({ from: 'old', to: null })
  })

  it('빼기가 실패하면 모달을 안 닫는다', async () => {
    removeTrackedCharacterMock.mockRejectedValue(new Error('저장 실패'))
    useWorldLeapStore.getState().noticeWorldLeap(이미관리중)

    await expect(useWorldLeapStore.getState().confirm()).rejects.toThrow('저장 실패')
    expect(useWorldLeapStore.getState().notice).toEqual(이미관리중)
  })
})

// 목적지를 모르는 것은 바꿀 대상이 없다. 그 모달의 주 버튼은 캐릭터 관리로 이동이다.
it('목적지를 모르면 갈아끼우지 않는다', async () => {
  useWorldLeapStore.getState().noticeWorldLeap(모름)

  await expect(useWorldLeapStore.getState().confirm()).resolves.toBeNull()
  expect(replaceTrackedCharacterMock).not.toHaveBeenCalled()
  expect(useWorldLeapStore.getState().notice).toEqual(모름)
})

// 저장이 실패했는데 모달만 사라지면 사용자는 바뀐 줄 안다.
it('교체가 실패하면 모달을 안 닫는다', async () => {
  replaceTrackedCharacterMock.mockRejectedValue(new Error('저장 실패'))
  useWorldLeapStore.getState().noticeWorldLeap(짚음)

  await expect(useWorldLeapStore.getState().confirm()).rejects.toThrow('저장 실패')
  expect(useWorldLeapStore.getState().notice).toEqual(짚음)
})

it('들고 있는 것이 없으면 확인도 거절도 아무 일을 안 한다', async () => {
  await useWorldLeapStore.getState().confirm()
  useWorldLeapStore.getState().dismiss()

  expect(replaceTrackedCharacterMock).not.toHaveBeenCalled()
  expect(removeTrackedCharacterMock).not.toHaveBeenCalled()
  expect(useWorldLeapStore.getState().dismissedOcids.size).toBe(0)
})

// 리프한 기간에 같은 처치가 두 ocid 로 한 번씩 기록된다. 짝을 찾으려면 두 ocid 가 이어져 있어야 하고,
// 앱이 리프를 확실히 아는 순간이 이 주 버튼이다.
describe('두 ocid 의 연결', () => {
  it('변경 을 누르면 옛 ocid 를 새 ocid 에 잇는다', async () => {
    useWorldLeapStore.getState().noticeWorldLeap(짚음)
    await useWorldLeapStore.getState().confirm()

    expect(linkWorldLeapMock).toHaveBeenCalledWith('old', 'new', expect.any(Date), mockSession)
  })

  it('목록에서 빼기 도 옛 ocid 를 새 ocid 에 잇는다', async () => {
    removeTrackedCharacterMock.mockResolvedValue(['new'])
    useWorldLeapStore.getState().noticeWorldLeap(이미관리중)
    await useWorldLeapStore.getState().confirm()

    expect(linkWorldLeapMock).toHaveBeenCalledWith('old', 'new', expect.any(Date), mockSession)
  })

  it('목적지를 모르면 잇지 않는다', async () => {
    useWorldLeapStore.getState().noticeWorldLeap(모름)
    await useWorldLeapStore.getState().confirm()

    expect(linkWorldLeapMock).not.toHaveBeenCalled()
  })

  it('추적 목록 저장이 실패하면 잇지 않는다', async () => {
    replaceTrackedCharacterMock.mockRejectedValue(new Error('저장 실패'))
    useWorldLeapStore.getState().noticeWorldLeap(짚음)

    await expect(useWorldLeapStore.getState().confirm()).rejects.toThrow('저장 실패')
    expect(linkWorldLeapMock).not.toHaveBeenCalled()
  })

  // 목록과 연결은 한 요청으로 가서 함께 남는다. 연결을 못 쓰면 저장이 되돌려지고 질문이 남는다.
  it('연결을 못 남기면 던지고 모달을 안 닫는다', async () => {
    replaceTrackedCharacterMock.mockResolvedValue(['new'])
    linkWorldLeapMock.mockRejectedValue(new Error('sqlite'))
    useWorldLeapStore.getState().noticeWorldLeap(짚음)

    await expect(useWorldLeapStore.getState().confirm()).rejects.toThrow('sqlite')
    expect(useWorldLeapStore.getState().notice).toEqual(짚음)
  })
})

// 수동 모드에서 옮겨간 캐릭터의 목록은 부르는 쪽이 넥슨에서 읽어 준다. 목록 · 연결과 같은 저장에 쓴다.
it('받은 수동 목록을 같은 저장에 쓴다', async () => {
  replaceTrackedCharacterMock.mockResolvedValue(['new'])
  const items = [{ contentKey: 'monster_park', kind: 'daily' as const }]
  useWorldLeapStore.getState().noticeWorldLeap(짚음)

  await useWorldLeapStore.getState().confirm([{ ocid: 'new', items }])

  expect(setManualTrackedContentMock).toHaveBeenCalledWith('new', items, mockSession)
})
