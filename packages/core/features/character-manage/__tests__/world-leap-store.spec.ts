// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))

const { runManualSave: runManualSaveMock } = jest.requireMock('../../manual-save/run') as Record<string, jest.Mock>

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
import { useWorldLeapStore } from '../world-leap-store'
import type { WorldLeapNotice } from '../world-leap'

const 옛것 = {
  ocid: 'old',
  name: '지내우시',
  world: '챌린저스2',
  worldKey: 'challengers_2',
  jobClass: '레테',
  level: 285,
  imageUrl: null,
}

const 짚음: WorldLeapNotice = {
  kind: 'confirmed',
  from: 옛것,
  to: { ocid: 'new', name: '지내우시', world: '엘리시움', worldKey: 'elysium', jobClass: '레테', level: 285 },
}
const 둘째: WorldLeapNotice = {
  kind: 'confirmed',
  from: { ...옛것, ocid: 'old-2', name: '낟낟' },
  to: { ...짚음.to, ocid: 'new-2', name: '낟낟' },
}

/** 옮겨간 캐릭터를 이미 관리 중이다. 할 일이 교체가 아니라 옛 것 해제다. */
const 이미관리중: WorldLeapNotice = { ...짚음, kind: 'alreadyTracked' }

const store = () => useWorldLeapStore.getState()
function 세움(...notices: readonly WorldLeapNotice[]): void {
  for (const notice of notices) store().noticeWorldLeap(notice)
}
/** 모달의 주 버튼. 지금 선 캐릭터를 모두 저장한다 */
const 확인 = () => store().confirm(store().notices)

beforeEach(() => {
  replaceTrackedCharacterMock.mockReset().mockResolvedValue(null)
  removeTrackedCharacterMock.mockReset().mockResolvedValue(null)
  linkWorldLeapMock.mockReset().mockResolvedValue(undefined)
  setManualTrackedContentMock.mockReset().mockResolvedValue(undefined)
  getRepresentativeCharacterMock.mockReset().mockResolvedValue(null)
  runManualSaveMock.mockClear()
  store().reset()
  useCharacterSelectionStore.setState({
    selectedOcidByPage: { content: null, boss: null },
    representativeOcid: null,
    isRepresentativeHydrated: false,
  })
})

// 한 번에 여러 캐릭터를 옮기면 모달마다 같은 질문에 연달아 답하게 된다.
describe('모달 하나에 모은다', () => {
  it('서 있는 동안 온 판정을 온 차례로 덧붙인다', () => {
    세움(짚음, 둘째)

    expect(store().notices).toEqual([짚음, 둘째])
  })

  // 회차마다 판정이 다시 돈다.
  it('이미 선 캐릭터는 다시 들이지 않는다', () => {
    세움(짚음, 둘째, 짚음)

    expect(store().notices).toEqual([짚음, 둘째])
  })
})

describe('닫으면', () => {
  // 화면을 오갈 때마다 로스터가 다시 돌아 같은 캐릭터를 또 짚는다.
  it('거기 선 캐릭터를 모두 이 실행 동안 다시 안 묻는다', () => {
    세움(짚음, 둘째)
    store().dismiss()
    세움(짚음, 둘째)

    expect(store().notices).toEqual([])
  })

  it('그 뒤에 처음 짚은 캐릭터는 묻는다', () => {
    세움(짚음)
    store().dismiss()
    세움(둘째)

    expect(store().notices).toEqual([둘째])
  })
})

// 남기면 다음에 로그인한 사람에게 앞 사람의 캐릭터를 묻는다.
it('비우면 물을 것도 닫은 기록도 남지 않는다', () => {
  세움(짚음)
  store().dismiss()
  세움(둘째)

  store().reset()
  expect(store().notices).toEqual([])
  세움(짚음)
  expect(store().notices).toEqual([짚음])
})

describe('주 버튼', () => {
  it('모든 캐릭터를 한 저장으로 바꾸고 마지막 목록을 돌려준다', async () => {
    const 섞임: WorldLeapNotice = { ...둘째, kind: 'alreadyTracked' }
    replaceTrackedCharacterMock.mockResolvedValue(['new', 'old-2', 'new-2'])
    removeTrackedCharacterMock.mockResolvedValue(['new', 'new-2'])
    세움(짚음, 섞임)

    await expect(확인()).resolves.toEqual(['new', 'new-2'])

    expect(runManualSaveMock).toHaveBeenCalledTimes(1)
    expect(replaceTrackedCharacterMock.mock.calls).toEqual([['old', 'new', mockSession]])
    expect(removeTrackedCharacterMock.mock.calls).toEqual([['old-2', mockSession]])
    expect(store().notices).toEqual([])
  })

  // 바꿀 것이 없던 캐릭터가 마지막이어도 앞 캐릭터가 바꾼 목록이 남아야 한다.
  it('뒤 캐릭터에 할 일이 없었으면 앞 캐릭터가 바꾼 목록을 돌려준다', async () => {
    replaceTrackedCharacterMock.mockResolvedValueOnce(['new']).mockResolvedValueOnce(null)
    세움(짚음, 둘째)

    await expect(확인()).resolves.toEqual(['new'])
  })

  // 모달이 화면 밖으로 나가 초안에 손이 안 닿는다. 초안이 이 값을 구독해 자기 목록도 옮긴다.
  it('바꾼 것과 뺀 것을 캐릭터마다 남겨 초안이 따라올 수 있게 한다', async () => {
    세움(짚음, { ...둘째, kind: 'alreadyTracked' })
    await 확인()

    expect(store().resolved).toEqual([
      { from: 'old', to: 'new' },
      { from: 'old-2', to: null },
    ])
  })

  // 저장은 누른 때의 캐릭터로 간다. 그사이 온 캐릭터를 함께 지우면 바꾸지 않은 채 질문만 사라진다.
  it('저장하는 동안 온 판정은 모달에 남는다', async () => {
    linkWorldLeapMock.mockImplementation(async () => 세움(둘째))
    세움(짚음)

    await 확인()

    expect(replaceTrackedCharacterMock).toHaveBeenCalledTimes(1)
    expect(store().notices).toEqual([둘째])
  })

  // 저장이 실패했는데 모달만 사라지면 사용자는 바뀐 줄 안다.
  it('저장이 실패하면 던지고 모든 캐릭터를 남긴다', async () => {
    linkWorldLeapMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('저장 실패'))
    세움(짚음, 둘째)

    await expect(확인()).rejects.toThrow('저장 실패')
    expect(store().notices).toEqual([짚음, 둘째])
    expect(store().resolved).toEqual([])
  })

  // 같은 회차에 이미 흐르고 있던 판정이 뒤늦게 올 수 있다.
  it('정리한 캐릭터는 뒤늦게 온 판정으로 다시 서지 않는다', async () => {
    세움(짚음)
    await 확인()
    세움(짚음)

    expect(store().notices).toEqual([])
  })

  // 리프한 기간에 같은 처치가 두 ocid 로 한 번씩 기록된다. 짝을 찾으려면 두 ocid 가 이어져 있어야 한다.
  it('바꾸든 빼든 캐릭터마다 옛 ocid 를 새 ocid 에 잇는다', async () => {
    세움(이미관리중, 둘째)
    await 확인()

    expect(linkWorldLeapMock.mock.calls).toEqual([
      ['old', 'new', expect.any(Date), mockSession],
      ['old-2', 'new-2', expect.any(Date), mockSession],
    ])
  })

  // 수동 모드에서 옮겨간 캐릭터의 목록은 부르는 쪽이 넥슨에서 읽어 준다.
  it('받은 수동 목록을 같은 저장에 쓴다', async () => {
    const items = [{ contentKey: 'monster_park', kind: 'daily' as const }]
    세움(짚음)

    await store().confirm(store().notices, [{ ocid: 'new', items }])

    expect(setManualTrackedContentMock).toHaveBeenCalledWith('new', items, mockSession)
  })
})

// 대표를 옮길지는 저장소가 정한다. today 가 구독하는 선택 스토어가 그 결과를 따라오지 않으면 대표 자리가 첫 번째로 떨어진다.
describe('대표', () => {
  it('대표였던 캐릭터를 바꾸면 선택 스토어가 새 ocid 를 든다', async () => {
    useCharacterSelectionStore.setState({ representativeOcid: 'old', isRepresentativeHydrated: true })
    replaceTrackedCharacterMock.mockResolvedValue(['new'])
    getRepresentativeCharacterMock.mockResolvedValue('new')
    세움(짚음)

    await 확인()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('new')
  })

  it('할 일이 없었으면 대표를 다시 읽지 않는다', async () => {
    세움(짚음)

    await 확인()

    expect(getRepresentativeCharacterMock).not.toHaveBeenCalled()
  })
})
