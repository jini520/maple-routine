// 컨텐츠 스케줄러 화면이 지키는 것을 적는다.
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { useState } from 'react'
import { Dimensions } from 'react-native'

import {
  useContentSchedulerStore,
  type ContentCharacterView,
  type ContentSchedulerStore,
} from '@maple-routine/core/features/content-scheduler/store'
import {
  useContentSchedule,
  type ContentSchedule,
} from '@maple-routine/core/features/content-scheduler/use-content-schedule'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'

import { flattenStyle, renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { ContentScreen } from '../ContentScreen'
import { useRefetchStaleOnFocus } from '../../../hooks/useRefetchStaleOnFocus'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { useMapleIdOwners } from '@maple-routine/core/features/maple-id/use-maple-id-owners'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'

// 이름이 `mock` 으로 시작해야 한다. babel-jest 가 `jest.mock` 팩토리 밖 변수 참조를 막는데
// 그 접두사만 예외로 통과시킨다(안 지키면 트랜스폼 단계에서 죽는다).
const mockShowError = jest.fn()
const mockNoticeApiKeyIssue = jest.fn()
const navigate = jest.fn()
// 층이 스택이 된 뒤로 **그룹 층으로 되돌리기** 는 액션이다. 화면이 이것도 부른다.
const dispatch = jest.fn()

// 머리의 받은 시각은 회차 쿼리의 `dataUpdatedAt` 에서 온다. 이 하네스에는 쿼리 클라이언트가 없어 훅을 세운다.
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: jest.fn(() => null) }))

// 동기화 실패는 인라인 문단이 아니라 토스트다.
jest.mock('@maple-routine/core/features/toast/store', () => ({
  useToastStore: { getState: () => ({ showError: mockShowError, showSuccess: jest.fn(), showInfo: jest.fn() }) },
}))

// 401·429 는 토스트가 아니라 키 재입력 진입점으로 간다.
jest.mock('@maple-routine/core/features/auth/store', () => ({
  useAuthStore: { getState: () => ({ noticeApiKeyIssue: mockNoticeApiKeyIssue }) },
}))

// 넥슨에서 받은 스케줄은 스토어가 아니라 `useContentSchedule` 이 낸다. 스토어에는 기기 값(수동 추적)과
// 탭만 남는다. 출처가 둘이라 목도 둘이다.
jest.mock('@maple-routine/core/features/content-scheduler/use-content-schedule', () => ({
  useContentSchedule: jest.fn(),
}))

jest.mock('@maple-routine/core/features/content-scheduler/store', () => ({
  useContentSchedulerStore: jest.fn(),
}))

// `useFocusEffect` 가 내비게이션 컨텍스트를 요구한다. 이 하네스는 화면 하나만 띄우므로 훅째 목으로
// 두고, 화면이 어느 열쇠를 넘기는지만 본다.
jest.mock('../../../hooks/useRefetchStaleOnFocus', () => ({ useRefetchStaleOnFocus: jest.fn() }))

// **로스터 조회 목은 여기 없다**. 이 화면은 더 이상 피커를 열지 않으므로 `schedule-sync` 를
// 아예 부르지 않는다. 그 목은 설정 화면 테스트로 옮겨갔다.

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))

// 메이플 ID 소속은 기기 저장소에서 읽는다. 이 하네스에는 저장소가 없어 훅째 세운다.
jest.mock('@maple-routine/core/features/maple-id/use-maple-id-owners', () => ({ useMapleIdOwners: jest.fn(() => null) }))

const mockedSchedule = jest.mocked(useContentSchedule)
const mockedStore = jest.mocked(useContentSchedulerStore)
const mockedRefetchStaleOnFocus = jest.mocked(useRefetchStaleOnFocus)
const mockedNavigation = jest.mocked(useScreenNavigation)
const mockedMapleIdOwners = jest.mocked(useMapleIdOwners)

type Schedule = ContentSchedule
// `ReturnType<typeof useContentSchedulerStore>` 은 **`unknown` 이 된다**. zustand 의 훅이 오버로드라
// tsc 가 셀렉터 시그니처를 집는다. 스토어가 그 타입을 이미 내보내므로 그것을 그대로 쓴다.
type Store = ContentSchedulerStore

/** 훅이 내는 스케줄. 렌더 사이에 바뀌지 않는 값이라 정적 목으로 충분하다. */
function mockSchedule(overrides: Partial<Schedule> = {}): Schedule {
  const schedule: Schedule = {
    status: 'idle',
    characters: [],
    error: null,
    trackedOcids: null,
    // 실물은 `Promise<void>` 다. 당김 훅이 회차의 **끝** 을 기다린다.
    refresh: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  }
  mockedSchedule.mockReturnValue(schedule)
  return schedule
}

/**
 * 탭이 스토어 소유라 정적 목으로는 전환이 렌더에 반영되지 않는다.
 * `setActiveTab` 을 불러도 다시 그릴 이유가 없다. 모킹된 훅도 렌더 중에 불리므로 여기서
 * `useState` 로 실물과 같은 "값 + 세터" 쌍을 흉내 낸다.
 */
function mockStore(overrides: Partial<Store> = {}): Store {
  const base = {
    manualTrackedByOcid: {},
    activeTab: 'daily' as const,
    setActiveTab: jest.fn(),
    selectedMapleId: null,
    setSelectedMapleId: jest.fn(),
    resetView: jest.fn(),
    ...overrides,
  } as Store

  mockedStore.mockImplementation(() => {
    const [activeTab, setActiveTab] = useState(base.activeTab)
    const [selectedMapleId, setSelectedMapleId] = useState(base.selectedMapleId)
    return { ...base, activeTab, setActiveTab, selectedMapleId, setSelectedMapleId }
  })
  return base
}

function character(overrides: Partial<ContentCharacterView> = {}): ContentCharacterView {
  return {
    ocid: 'ocid-1',
    characterName: '캐릭터1',
    dailyContents: [],
    weeklyContents: [],
    isStale: false,
    syncedAt: null,
    error: null,
    ...overrides,
  }
}

async function renderScreen(): Promise<ReturnType<typeof renderOverlay>> {
  return renderOverlay(<ContentScreen />)
}

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

/** 글자에서 위로 올라가 실제로 눌리는 조상을 찾는 도우미. */
function buttonAt(label: string, index = 0): AtomElement {
  let node: AtomElement | null = screen.getAllByText(label)[index]
  while (node !== null && node.props.role !== 'button') node = node.parent
  if (node === null) throw new Error(`버튼을 찾지 못했다: ${label}`)
  return node
}

function button(label: string): AtomElement {
  return buttonAt(label)
}

/** 스크롤 셸에 붙은 당겨서 새로고침 컨트롤. */
function refreshControl(): { refreshing: boolean; onRefresh: () => void } {
  return screen.getByTestId('screen-scroll').props.refreshControl.props
}

beforeEach(() => {
  mockShowError.mockClear()
  mockNoticeApiKeyIssue.mockClear()
  mockedRefetchStaleOnFocus.mockClear()
  navigate.mockClear()
  dispatch.mockClear()
  // 이 화면은 하위 층에 산다. 층 스택 깊이 2 여야 `useOpenTab` 이 실제와 같이 되돌린다.
  // `dispatch` 를 그대로 물려 그 액션이 어디로 가는지를 기존 단언이 계속 본다.
  mockedNavigation.mockReturnValue({
    navigate,
    dispatch,
    goBack: jest.fn(),
    getParent: () => ({ getState: () => ({ routes: [{}, {}] }), dispatch }),
  } as never)
  useTrackingModeStore.setState({ mode: 'auto' })
  // 케이스가 한쪽만 고쳐도 다른 쪽이 비지 않게 둘 다 기본값으로 세운다.
  mockSchedule()
  mockStore()
})

// 고른 캐릭터는 `useCharacterSelectionStore` 의 컨텐츠 칸이 갖는다.
// 실물 스토어라 값이 파일 안에서 넘어가므로 테스트마다 되돌린다.
beforeEach(() => {
  useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: null } })
  useMapleIdNamesStore.setState({ names: {} })
  mockedMapleIdOwners.mockReturnValue(null)
})

describe('ContentScreen: 빈 상태와 마운트', () => {
  // 탭 화면은 한 번 마운트되면 살아 있어 마운트의 자동 조회가 다시 돌지 않는다. 돌아올 때 만료된
  // 회차만 다시 받는다. 열쇠가 다르면 그 재조회가 엉뚱한 캐시에 닿는다.
  it('포커스가 올 때 만료된 회차만 다시 받도록 useRefetchStaleOnFocus 에 schedule-round 열쇠를 넘긴다', async () => {
    await renderScreen()

    expect(mockedRefetchStaleOnFocus).toHaveBeenCalledWith(['schedule-round'])
  })

  it('추적 목록이 빈 배열이면 빈 상태 안내만 보인다', async () => {
    mockSchedule({ trackedOcids: [] })

    await renderScreen()

    expect(screen.getByText('표시할 캐릭터가 없습니다')).toBeTruthy()
    expect(screen.queryByTestId('screen-scroll')).toBeNull()
  })

  // `null` 은 "0명"이 아니라 "아직 안 읽었다"다. 콜드 스타트 첫 페인트가
  // 모르는 사실을 단정하면 안 된다.
  it('추적 목록이 null(미로드)이면 빈 상태가 아니라 로딩을 보여준다', async () => {
    mockSchedule({ trackedOcids: null, status: 'idle' })

    await renderScreen()

    expect(screen.queryByText('표시할 캐릭터가 없습니다')).toBeNull()
    expect(screen.getByText('불러오고 있어요')).toBeTruthy()
  })

  // 이 화면은 피커를 열지 않는다. 설정 탭을 **열린 채로** 연다.
  it('빈 상태 CTA 를 누르면 설정 탭을 피커가 열린 채로 연다', async () => {
    mockSchedule({ trackedOcids: [] })
    await renderScreen()

    await press(button('캐릭터 선택하기'))

    // 층이 스택이 되면서 이동이 두 단 중첩이 됐다. 설정은 **그룹 층**에
    // 살고, 파라미터는 가장 안쪽 화면에 붙는다.
    expect(navigate).toHaveBeenCalledWith('Main', {
      screen: 'Groups',
      params: { screen: 'Settings', params: { openPicker: true } },
    }, { pop: true })
    // **먼저 층을 바닥으로 되돌린다.** 이 화면은 하위 층에 살고 설정은 그룹 층에 사는데, 그룹 층은
    // 스택 바닥이라 그냥 이동하면 바닥에 있는 것을 한 번 더 쌓는다. 그러면 바는 ← 를 안 그리는데
    // 가장자리 스와이프는 뒤로 가는 어긋난 프레임이 된다.
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'POP_TO_TOP' }))
    expect(screen.queryByTestId('character-tracking-picker-modal')).toBeNull()
  })
})

// 고른 캐릭터와 탭은 컨텐츠 스케줄러에 있는 동안만 남는다. 페이지를 떠나면 탭 화면을 새로 마운트하므로 언마운트가 곧 떠날 때다.
describe('ContentScreen: 페이지를 떠날 때', () => {
  const twoCharacters = (): void => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1', 'ocid-2'],
      characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })],
    })
  }

  // 컨텐츠와 보스는 서로 캐릭터를 넘기지 않는다. 옆 하위로 옮기는 것도 페이지를 떠나는 것이다.
  it('보스에서 고른 캐릭터와 상관없이 첫 캐릭터로 열린다', async () => {
    twoCharacters()
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: 'ocid-2' } })

    await renderScreen()

    expect(screen.getAllByTestId('character-portrait').map((one) => one.props.accessibilityState?.selected)).toEqual([true, false])
  })

  it('언마운트하면 컨텐츠 칸을 비우고 탭과 공유 탭의 메이플 ID 를 처음으로 돌린다. 보스 칸은 둔다', async () => {
    twoCharacters()
    const store = mockStore()
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: 'ocid-2' } })
    const view = await renderScreen()
    await press(screen.getAllByTestId('character-portrait')[1])
    expect(useCharacterSelectionStore.getState().selectedOcidByPage.content).toBe('ocid-2')
    expect(store.resetView).not.toHaveBeenCalled()

    await act(async () => {
      view.unmount()
    })

    expect(useCharacterSelectionStore.getState().selectedOcidByPage).toEqual({ content: null, boss: 'ocid-2' })
    expect(store.resetView).toHaveBeenCalledTimes(1)
  })
})

describe('ContentScreen: 목록', () => {
  const withContents = (): void => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          dailyContents: [
            { contentKey: null, apiName: '일일항목', kind: 'contents', isRegistered: true, nowCount: 1, maxCount: 3, questState: null },
            { contentKey: null, apiName: '미등록', kind: 'contents', isRegistered: false, nowCount: 0, maxCount: 3, questState: null },
          ],
          weeklyContents: [
            { contentKey: null, apiName: '주간항목', kind: 'contents', isRegistered: true, nowCount: 2, maxCount: 4, questState: null },
          ],
        }),
      ],
    })
  }

  it('기본 탭은 일일이고 등록된 항목만 보인다', async () => {
    withContents()

    await renderScreen()

    expect(screen.getByText('일일항목')).toBeTruthy()
    expect(screen.queryByText(/미등록/)).toBeNull()
    expect(screen.queryByText(/주간항목/)).toBeNull()
  })

  it('주간 탭을 누르면 주간 항목만 보인다', async () => {
    withContents()
    await renderScreen()

    await press(button('주간'))

    expect(screen.getByText('주간항목')).toBeTruthy()
    expect(screen.queryByText(/일일항목/)).toBeNull()
  })

  // 캐시가 있으면 재검증 중에도 계속 보여준다(셸 승계 카드는 보여줄 게 없을 때만).
  it('status 가 loading 이어도 캐시된 목록이 있으면 로딩 표시 대신 목록을 보여준다', async () => {
    mockSchedule({
      status: 'loading',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          dailyContents: [
            { contentKey: null, apiName: '캐시항목', kind: 'contents', isRegistered: true, nowCount: 1, maxCount: 2, questState: null },
          ],
        }),
      ],
    })

    await renderScreen()

    expect(screen.getByText('캐시항목')).toBeTruthy()
    expect(screen.queryByText('불러오고 있어요')).toBeNull()
  })

  it('status 가 loading 이고 캐시도 없으면 로딩을 보여준다', async () => {
    mockSchedule({ status: 'loading', trackedOcids: ['ocid-1'], characters: [] })

    await renderScreen()

    expect(screen.getByText('불러오고 있어요')).toBeTruthy()
  })

  // 드롭다운이 초상화 레일이 되면서 **실제로 캐릭터가 바뀐다**. 전에는 목록(열린
  // 상태)이 없어 이 케이스가 **프롭이 있다** 까지밖에 못 봤다.
  // **부르는가** 가 아니라 **고른 것이 바뀌는가** 를 본다. 선택이 스토어 하나가 되면서
  // 그 값이 곧 다른 화면이 보는 값이다(공유가 전파 단계 없이 성립하는 자리).
  it('레일에서 다른 초상화를 누르면 고른 캐릭터가 그 ocid 가 된다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1', 'ocid-2'],
      characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })],
    })
    await renderScreen()

    await press(screen.getAllByTestId('character-portrait')[1])

    expect(useCharacterSelectionStore.getState().selectedOcidByPage.content).toBe('ocid-2')
  })

  // 링이 세는 것과 카드 목록이 **같은 함수**에서 나온다. 등록 안 된 항목은 둘 다에서 빠진다.
  it('레일의 링은 표시 목록과 같은 것을 센다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          dailyContents: [
            { contentKey: null, apiName: '완료됨', kind: 'quest', isRegistered: true, nowCount: 0, maxCount: 0, questState: 2 },
            { contentKey: null, apiName: '미완료', kind: 'quest', isRegistered: true, nowCount: 0, maxCount: 0, questState: 0 },
            // 등록 안 된 항목은 목록에 없으므로 분모에도 없다.
            { contentKey: null, apiName: '미등록', kind: 'quest', isRegistered: false, nowCount: 0, maxCount: 0, questState: 0 },
          ],
        }),
      ],
    })

    await renderScreen()

    expect(screen.getByTestId('character-portrait').props.accessibilityLabel).toContain('일일 1/2')
  })

  // 훅은 레벨 내림차순으로 준다. 그 위에 사용자가
  // 정한 저장 배열 순서를 얹는다. 그래서 **입력 순서와 다른 순서**로 주는 것이 이 케이스의 요점이다.
  it('레일 순서는 훅 순서가 아니라 trackedOcids 저장 순서다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-2', 'ocid-1'],
      characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })],
    })

    await renderScreen()

    expect(screen.getAllByTestId('character-portrait').map((node) => node.props.accessibilityLabel)).toEqual([
      expect.stringContaining('캐릭터2'),
      expect.stringContaining('캐릭터1'),
    ])
  })

  // 순서를 정하는 함수가 목록의 크기를 바꾸면 안 된다. 저장 직후·동기화 중간 커밋에서 두 목록이
  // 한순간 어긋나는데, 그때 카드가 통째로 사라지는 것이 가장 나쁜 실패다.
  it('저장 목록에 없는 캐릭터도 레일에서 사라지지 않는다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-2'],
      characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })],
    })

    await renderScreen()

    expect(screen.getAllByTestId('character-portrait').map((node) => node.props.accessibilityLabel)).toEqual([
      expect.stringContaining('캐릭터2'),
      expect.stringContaining('캐릭터1'),
    ])
  })
})

// 에픽 던전 주 3회 한도. 카드와 링이 같은 판정을 본다. 원천은 표시 목록이 아니라 병합된 목록 전체다.
// 목록은 카테고리 묶음 제목으로 나눈다. 제목 옆 수는 링과 같은 함수로 센다.
describe('ContentScreen: 묶음 제목', () => {
  const quest = (key: string, questState: 0 | 1 | 2) => ({
    contentKey: key,
    apiName: key,
    kind: 'quest' as const,
    isRegistered: true,
    nowCount: 0,
    maxCount: 0,
    questState,
  })

  /** 그 이름의 묶음 제목 줄에 선 글자들. */
  function headerTexts(label: string): string[] {
    const header = screen.getAllByTestId('group-header').find((node) => within(node).queryByText(label) !== null)
    if (header === undefined) throw new Error(`묶음 제목을 찾지 못했다: ${label}`)
    return within(header)
      .queryAllByText(/.+/)
      .map((node) => String(node.props.children))
  }

  it('묶음마다 카테고리 이름과 완료 수/항목 수가 서고, 수를 더하면 링의 수와 같다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          level: 300,
          weeklyContents: [
            { contentKey: 'erda_spectrum', apiName: '에르다', kind: 'contents', isRegistered: true, nowCount: 1, maxCount: 1, questState: null },
            { contentKey: 'hungry_muto', apiName: '무토', kind: 'contents', isRegistered: true, nowCount: 0, maxCount: 1, questState: null },
            quest('weekly_quest_critias', 2),
          ],
        }),
      ],
    })
    await renderScreen()

    await press(button('주간'))

    expect(headerTexts('아케인리버 지역 퀘스트')).toEqual(['아케인리버 지역 퀘스트', '1/2'])
    expect(headerTexts('주간 퀘스트')).toEqual(['주간 퀘스트', '1/1'])
    expect(screen.getByTestId('character-portrait').props.accessibilityLabel).toContain('주간 2/3')
  })

  it('요구 레벨에 못 미치는 항목만 있는 묶음은 수가 없다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      // 기어드락 조사는 295 부터다.
      characters: [character({ level: 200, dailyContents: [quest('daily_quest_geardrak', 0)] })],
    })

    await renderScreen()

    expect(headerTexts('일일 퀘스트')).toEqual(['일일 퀘스트'])
  })

  it('컨텐츠 표에 없는 컨텐츠는 맨 뒤의 기타 묶음에 선다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          level: 300,
          dailyContents: [
            { contentKey: null, apiName: '[일일 퀘스트] 새 지역', kind: 'quest', isRegistered: true, nowCount: 0, maxCount: 0, questState: 2 },
            quest('daily_quest_cernium', 0),
          ],
        }),
      ],
    })

    await renderScreen()

    const labels = screen.getAllByTestId('group-header').map((node) => within(node).queryAllByText(/.+/)[0].props.children)
    expect(labels).toEqual(['일일 퀘스트', '기타'])
    expect(headerTexts('기타')).toEqual(['기타', '1/1'])
  })
})

describe('ContentScreen: 공유 탭', () => {
  /** 다 깬 던전은 5, 안 깬 던전은 0 이다. 최대 횟수는 병합이 덮은 표의 5 다. */
  const epic = (key: string, name: string, nowCount: number, isRegistered = true) => ({
    contentKey: `epic_dungeon_${key}`,
    apiName: `에픽 던전 : ${name}`,
    kind: 'contents' as const,
    isRegistered,
    nowCount,
    maxCount: 5,
    questState: null,
  })
  const monsterPark = (nowCount: number) => ({
    contentKey: 'monster_park',
    apiName: '몬스터 파크',
    kind: 'contents' as const,
    isRegistered: true,
    nowCount,
    maxCount: 7,
    questState: null,
  })

  /** 메이플 ID A 에 캐릭터 둘(a1 · a2), B 에 하나(b1). */
  function withMapleIds(characters: ContentCharacterView[]): void {
    mockSchedule({ status: 'loaded', trackedOcids: characters.map((one) => one.ocid), characters })
    mockedMapleIdOwners.mockReturnValue({ ofOcid: { a1: 'A', a2: 'A', b1: 'B' }, order: ['A', 'B'] })
    useMapleIdNamesStore.setState({ names: { A: '본계정', B: '부계정' } })
  }

  // 탭이 셋이면 기준 폭 360 에서 제목이 잘려 탭을 중간 크기로 줄였다. 중간 크기의 글자는 `관리` 와 같은 크기다.
  it('탭은 일일 · 주간 · 공유 셋이고, 글자가 머리의 관리와 같은 크기다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })

    await renderScreen()

    expect(button('일일')).toBeTruthy()
    expect(button('주간')).toBeTruthy()
    expect(button('공유')).toBeTruthy()
    expect(flattenStyle(screen.getByText('공유').props.style).fontSize).toBe(flattenStyle(screen.getByText('관리').props.style).fontSize)
  })

  it('공유 컨텐츠는 일일 탭에 나오지 않는다', async () => {
    withMapleIds([character({ ocid: 'a1', characterName: '가', dailyContents: [monsterPark(3)] })])

    await renderScreen()

    expect(screen.queryByText(/몬스터파크/)).toBeNull()
  })

  it('공유 탭의 레일에는 캐릭터 대신 메이플 ID 별칭이 서고, 대표 캐릭터는 가장 레벨이 높은 캐릭터다', async () => {
    withMapleIds([
      character({ ocid: 'a1', characterName: '가', level: 200 }),
      character({ ocid: 'b1', characterName: '나', level: 260 }),
      character({ ocid: 'a2', characterName: '다', level: 280 }),
    ])
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'b1', boss: null } })
    await renderScreen()

    await press(button('공유'))

    const portraits = screen.getAllByTestId('character-portrait').map((one) => one.props.accessibilityLabel)
    expect(portraits).toEqual(['본계정', '부계정'])
    // 처음 고른 메이플 ID 는 지금 고른 캐릭터(b1)의 것이다.
    expect(screen.getAllByTestId('character-portrait').map((one) => one.props.accessibilityState?.selected)).toEqual([false, true])
  })

  it('별칭을 골라도 고른 캐릭터는 그대로다', async () => {
    withMapleIds([
      character({ ocid: 'a1', characterName: '가', level: 200 }),
      character({ ocid: 'b1', characterName: '나', level: 260 }),
    ])
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'a1', boss: null } })
    await renderScreen()
    await press(button('공유'))

    await press(screen.getByLabelText('부계정'))

    expect(useCharacterSelectionStore.getState().selectedOcidByPage.content).toBe('a1')
  })

  it('고른 메이플 ID 의 캐릭터 가운데 가장 앞선 값을 그린다. 다른 메이플 ID 의 값은 섞지 않는다', async () => {
    withMapleIds([
      character({ ocid: 'a1', characterName: '가', dailyContents: [monsterPark(2)] }),
      character({ ocid: 'a2', characterName: '다', dailyContents: [monsterPark(5)] }),
      character({ ocid: 'b1', characterName: '나', dailyContents: [monsterPark(6)] }),
    ])
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'a1', boss: null } })
    await renderScreen()

    await press(button('공유'))

    expect(screen.getByText('5')).toBeTruthy()
    expect(screen.queryByText('6')).toBeNull()
  })

  it('에픽 던전 3종을 같은 메이플 ID 의 캐릭터들이 끝내면 남은 1종의 카드가 마감이다', async () => {
    withMapleIds([
      character({ ocid: 'a1', characterName: '가', weeklyContents: [epic('high_mountain', '하이마운틴', 5), epic('aurum_regis', '아우룸 레기스', 0)] }),
      character({
        ocid: 'a2',
        characterName: '다',
        weeklyContents: [epic('angler_company', '앵글러 컴퍼니', 5), epic('nightmare_paradise', '악몽선경', 5, false)],
      }),
    ])
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'a1', boss: null } })
    await renderScreen()

    await press(button('공유'))

    expect(screen.getAllByText('마감')).toHaveLength(1)
  })

  // 네 곳 가운데 세 곳만 돈다. 등록하지 않은 던전의 완료도 한도를 채운다.
  it('에픽 던전 묶음의 수는 그 메이플 ID 의 완료 수/주간 한도다', async () => {
    withMapleIds([
      character({ ocid: 'a1', characterName: '가', weeklyContents: [epic('high_mountain', '하이마운틴', 5), epic('aurum_regis', '아우룸 레기스', 0)] }),
      character({ ocid: 'a2', characterName: '다', weeklyContents: [epic('nightmare_paradise', '악몽선경', 5, false)] }),
    ])
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'a1', boss: null } })
    await renderScreen()

    await press(button('공유'))

    const header = screen.getAllByTestId('group-header').find((node) => within(node).queryByText('에픽 던전') !== null)
    expect(header).toBeDefined()
    expect(within(header!).getByText('2/3')).toBeTruthy()
  })

  it('링은 공유 컨텐츠를 세지 않는다', async () => {
    withMapleIds([character({ ocid: 'a1', characterName: '가', weeklyContents: [epic('high_mountain', '하이마운틴', 0)] })])

    await renderScreen()

    expect(screen.getByTestId('character-portrait').props.accessibilityLabel).toContain('주간 0/0')
  })

  it('메이플 ID 소속을 아직 못 읽었으면 빈 상태 대신 로딩을 보인다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['a1'], characters: [character({ ocid: 'a1' })] })
    await renderScreen()

    await press(button('공유'))

    expect(screen.getByText('불러오고 있어요')).toBeTruthy()
    expect(screen.queryByText('등록된 공유 컨텐츠가 없습니다')).toBeNull()
  })

  it('보일 공유 컨텐츠가 없으면 빈 상태다', async () => {
    withMapleIds([character({ ocid: 'a1', characterName: '가' })])
    await renderScreen()

    await press(button('공유'))

    expect(screen.getByText('등록된 공유 컨텐츠가 없습니다')).toBeTruthy()
  })
})

describe('ContentScreen: 재조회', () => {
  const loaded = (status: Schedule['status'] = 'loaded'): Schedule =>
    mockSchedule({ status, trackedOcids: ['ocid-1'], characters: [character()] })

  // 추적 목록은 훅이 캐시에서 안다. 화면이 넘기면 그 사이 저장이 바뀐 목록을 덮어쓴다.
  it('당겨서 새로고침하면 훅의 refresh 를 인자 없이 부른다', async () => {
    const schedule = loaded()
    await renderScreen()

    await act(async () => {
      refreshControl().onRefresh()
    })

    expect(schedule.refresh).toHaveBeenCalledWith()
  })

  // 회귀 가드. 조회 중 과 당겼다 는 다른 사실이다.
  //
  // `refreshing = status === 'loading'` 으로 두면 화면 마운트 하이드레이션만으로 인디케이터가
  // 프로그램적으로 열린다.
  it('조회 중이어도 인디케이터는 안 돈다', async () => {
    loaded('loading')
    await renderScreen()

    expect(refreshControl().refreshing).toBe(false)
  })

  // 그리고 당기면 **돈다**. 위 가드가 **인디케이터를 없앤 것** 으로 읽히지 않게 짝으로 둔다.
  it('당기면 그 회차 동안 인디케이터가 돈다', async () => {
    const schedule = loaded()
    let 회차_끝내기 = (): void => undefined
    jest.mocked(schedule.refresh).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          회차_끝내기 = resolve
        }),
    )
    await renderScreen()

    await act(async () => {
      refreshControl().onRefresh()
    })
    expect(refreshControl().refreshing).toBe(true)

    await act(async () => {
      회차_끝내기()
    })
    expect(refreshControl().refreshing).toBe(false)
  })

})

describe('ContentScreen: 갱신 시각', () => {
  // **자리는 지킨다.** 값이 들어오는 순간 줄이 생기면 헤더가 16 만큼 내려앉고 그 아래 화면
  // 전체가 한 번 밀린다. 콜드 스타트 첫 진입에서 실제로 일어난다.
  it('받은 적이 없으면 글자만 빈다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    await renderScreen()

    expect(screen.getByTestId('data-freshness')).toHaveTextContent('')
  })
})

describe('ContentScreen: 실패의 목적지', () => {
  const failWith = (error: Schedule['error']): void => {
    mockSchedule({ status: 'error', error, trackedOcids: ['ocid-1'], characters: [character()] })
  }

  it('401 은 토스트가 아니라 키 무효화 경로로 간다', async () => {
    failWith({ kind: 'invalidApiKey' })

    await renderScreen()

    expect(mockNoticeApiKeyIssue).toHaveBeenCalledWith('invalid', undefined)
    expect(mockShowError).not.toHaveBeenCalled()
  })

  it('429 도 같은 진입점을 탄다. 토스트는 아예 없다', async () => {
    failWith({ kind: 'rateLimited' })

    await renderScreen()

    expect(mockNoticeApiKeyIssue).toHaveBeenCalledWith('rateLimited', undefined)
    expect(mockShowError).not.toHaveBeenCalled()
  })

  it('네트워크 실패는 다시 시도 액션이 붙은 토스트다', async () => {
    const schedule = mockSchedule({
      status: 'error',
      error: { kind: 'network' },
      trackedOcids: ['ocid-1'],
      characters: [character()],
    })
    await renderScreen()

    expect(mockShowError).toHaveBeenCalledTimes(1)
    const action = mockShowError.mock.calls[0][1] as { label: string; onClick: () => void }
    expect(action.label).toBe('다시 시도')
    action.onClick()
    expect(schedule.refresh).toHaveBeenCalledWith()
  })

  // 실패의 대부분은 전역이 아니라 **캐릭터별**로 온다.
  it('캐릭터별 실패도 토스트다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ error: { kind: 'network' } })],
    })

    await renderScreen()

    expect(mockShowError).toHaveBeenCalledTimes(1)
  })

  // **조회 불가는 토스트가 아니다.** 사건이 아니라 그 캐릭터를 고르고 있는 동안 계속 참인
  // 상태라, 토스트로 두면 고를 때마다·돌아올 때마다 같은 문구가 다시 뜬다(관측된 증상).
  it('characterUnavailable 은 토스트를 안 띄우고 내용 자리에 안내를 세운다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ error: { kind: 'characterUnavailable' } })],
    })

    const { getByText } = await renderScreen()

    expect(mockShowError).not.toHaveBeenCalled()
    expect(getByText('이 캐릭터는 조회할 수 없습니다')).toBeTruthy()
  })

  // 처방이 새로고침이 아니라 캐릭터 관리라 그 길을 버튼으로 준다.
  it('그 안내에 캐릭터 관리로 가는 버튼이 있다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ error: { kind: 'characterUnavailable' } })],
    })

    const { getByText } = await renderScreen()

    expect(getByText('캐릭터 관리로 이동하기')).toBeTruthy()
  })

  it('isStale 이지만 error 가 없으면(캐시 우선 표시) 아무것도 알리지 않는다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ isStale: true, error: null })],
    })

    await renderScreen()

    expect(mockShowError).not.toHaveBeenCalled()
    expect(mockNoticeApiKeyIssue).not.toHaveBeenCalled()
  })
})

describe('ContentScreen: 수동 트래킹 모드', () => {
  beforeEach(() => {
    useTrackingModeStore.setState({ mode: 'manual' })
  })

  it('추적 중인 항목을 등록 여부와 무관하게 보여준다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          dailyContents: [
            {
              contentKey: 'daily_quest_road_of_vanishing',
              apiName: '[일일 퀘스트] 소멸의 여로 조사',
              kind: 'quest',
              isRegistered: false,
              nowCount: 0,
              maxCount: 0,
              questState: 1,
            },
          ],
        }),
      ],
    })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [{ contentKey: 'daily_quest_road_of_vanishing', kind: 'daily' }] } })

    await renderScreen()

    expect(screen.getByText('소멸의 여로')).toBeTruthy()
  })

  // 멤버십의 `kind` 가 저장 시점에 확정돼 각 탭은 자기 것만 그린다.
  it('항목은 자기 kind 의 탭에만 나온다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [{ contentKey: 'mu_lung_dojo', kind: 'weekly' }] } })
    await renderScreen()

    expect(screen.queryByText('무릉도장')).toBeNull()

    await press(button('주간'))
    // 묶음 제목과 카드 이름이 같은 글자다.
    expect(screen.getAllByText('무릉도장')).toHaveLength(2)
  })

  // 머리 글자는 `관리` 로 짧고, 스크린 리더는 버튼 이름만 읽으므로 이름에 무엇의 관리인지 남는다.
  it('헤더의 "관리"를 누르면 관리 페이지로 민다. 스크린 리더 이름은 "컨텐츠 관리"다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    await renderScreen()

    expect(screen.getByText('관리')).toBeTruthy()
    await press(screen.getByLabelText('컨텐츠 관리'))

    expect(navigate).toHaveBeenCalledWith('ContentManage')
  })

  // 빈 상태 CTA 가 지시하는 곳으로 데려간다(자동 모드는 목적지가 앱 밖이라 CTA 없음).
  it('빈 상태 CTA 도 같은 곳으로 민다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    await renderScreen()

    expect(screen.getByText('추적할 일일 컨텐츠가 없습니다')).toBeTruthy()
    await press(buttonAt('컨텐츠 관리'))
    expect(navigate).toHaveBeenCalledWith('ContentManage')
  })

  it('공유 탭의 빈 상태도 컨텐츠 관리로 민다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['a1'], characters: [character({ ocid: 'a1' })] })
    mockedMapleIdOwners.mockReturnValue({ ofOcid: { a1: 'A' }, order: ['A'] })
    await renderScreen()
    await press(button('공유'))

    expect(screen.getByText('추적할 공유 컨텐츠가 없습니다')).toBeTruthy()
    await press(buttonAt('컨텐츠 관리'))
    expect(navigate).toHaveBeenCalledWith('ContentManage')
  })

  it('자동 모드에서는 머리의 "관리" 도 CTA 도 없다', async () => {
    useTrackingModeStore.setState({ mode: 'auto' })
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })

    await renderScreen()

    expect(screen.queryByText('관리')).toBeNull()
    expect(screen.queryByText('컨텐츠 관리')).toBeNull()
    expect(screen.getByText('등록된 일일 컨텐츠가 없습니다')).toBeTruthy()
  })
})

const 원래_창 = { window: Dimensions.get('window'), screen: Dimensions.get('screen') }

/** 창 크기를 바꾼다. 그린 뒤에 부르면 화면을 돌린 것이다. */
async function 창(width: number, height: number): Promise<void> {
  const size = { width, height, scale: 2, fontScale: 1 }
  await act(async () => Dimensions.set({ window: size, screen: size }))
}

describe('ContentScreen: 태블릿', () => {
  afterEach(async () => {
    await act(async () => Dimensions.set(원래_창))
  })

  const daily = (name: string) => ({
    contentKey: null,
    apiName: name,
    kind: 'contents' as const,
    isRegistered: true,
    nowCount: 0,
    maxCount: 3,
    questState: null,
  })

  /** 일일 넷인 첫째와 하나인 둘째 */
  function withTwo(second: Partial<ContentCharacterView> = {}): void {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1', 'ocid-2'],
      characters: [
        character({ dailyContents: ['가', '나', '다', '라'].map(daily) }),
        character({ ocid: 'ocid-2', characterName: '캐릭터2', dailyContents: [daily('둘째 일일')], ...second }),
      ],
    })
  }

  const boards = (): AtomElement[] => screen.getAllByTestId('scheduler-board')

  it('레일 대신 추적하는 캐릭터마다 판이 서고, 판마다 그 캐릭터의 목록이다', async () => {
    await 창(820, 1180)
    withTwo()

    await renderScreen()

    expect(screen.queryByTestId('character-rail')).toBeNull()
    expect(boards()).toHaveLength(2)
    expect(within(boards()[0]).getByText('캐릭터1')).toBeTruthy()
    expect(within(boards()[0]).queryByText('둘째 일일')).toBeNull()
    expect(within(boards()[1]).getByText('둘째 일일')).toBeTruthy()
  })

  it('타일은 아이패드 세로에서 한 줄에 넷, 돌리면 여섯이다', async () => {
    await 창(820, 1180)
    withTwo()
    await renderScreen()
    const firstRow = (): AtomElement => within(boards()[0]).getAllByTestId('scheduler-board-cards-row')[0]
    expect(firstRow().children).toHaveLength(4)

    await 창(1180, 820)

    expect(firstRow().children).toHaveLength(6)
  })

  // 태블릿은 폭이 달라도 배치가 같다. 머리가 왼쪽에 서면 넓은 폭에서만 타일이 좁아진다.
  it.each([
    [744, 1133],
    [1180, 820],
  ])('창 %i × %i 에서 판 머리는 판 위 한 줄이다', async (width, height) => {
    await 창(width, height)
    withTwo()

    await renderScreen()

    expect(flattenStyle(boards()[0].props.style).flexDirection).toBeUndefined()
    expect(flattenStyle(screen.getAllByTestId('scheduler-board-head')[0].props.style)).toMatchObject({ flexDirection: 'row' })
  })

  it('판의 관리는 그 캐릭터의 컨텐츠 관리를 연다', async () => {
    await 창(820, 1180)
    useTrackingModeStore.setState({ mode: 'manual' })
    withTwo()
    await renderScreen()

    await press(within(boards()[1]).getAllByLabelText('컨텐츠 관리')[0])

    expect(useCharacterSelectionStore.getState().selectedOcidByPage.content).toBe('ocid-2')
    expect(navigate).toHaveBeenCalledWith('ContentManage')
  })

  it('자동 모드의 판에는 관리가 없다', async () => {
    await 창(820, 1180)
    withTwo()

    await renderScreen()

    expect(screen.queryByLabelText('컨텐츠 관리')).toBeNull()
  })

  it('조회할 수 없는 캐릭터의 판에만 안내가 서고, 나머지 판은 목록 그대로다', async () => {
    await 창(820, 1180)
    withTwo({ error: { kind: 'characterUnavailable' } })

    await renderScreen()

    expect(within(boards()[1]).getByText('이 캐릭터는 조회할 수 없습니다')).toBeTruthy()
    expect(within(boards()[0]).queryByText('이 캐릭터는 조회할 수 없습니다')).toBeNull()
    expect(mockShowError).not.toHaveBeenCalled()
  })

  // 폰은 고른 캐릭터의 실패만 알리지만 태블릿은 모든 캐릭터가 보인다.
  it('고르지 않은 캐릭터의 실패도 토스트로 한 번 알린다', async () => {
    await 창(820, 1180)
    withTwo({ error: { kind: 'network' } })

    await renderScreen()

    expect(mockShowError).toHaveBeenCalledTimes(1)
  })

  it('빈 판은 그 판에 빈 상태가 선다', async () => {
    await 창(820, 1180)
    withTwo({ dailyContents: [] })

    await renderScreen()

    expect(within(boards()[1]).getByText('등록된 일일 컨텐츠가 없습니다')).toBeTruthy()
    expect(within(boards()[0]).queryByTestId('empty-state')).toBeNull()
  })

  describe('공유 탭', () => {
    beforeEach(async () => {
      await 창(820, 1180)
      mockSchedule({
        status: 'loaded',
        trackedOcids: ['a1', 'b1', 'a2'],
        characters: [
          character({ ocid: 'a1', characterName: '가' }),
          character({ ocid: 'b1', characterName: '나' }),
          character({ ocid: 'a2', characterName: '다' }),
        ],
      })
      mockedMapleIdOwners.mockReturnValue({ ofOcid: { a1: 'A', a2: 'A', b1: 'B' }, order: ['A', 'B'] })
      useMapleIdNamesStore.setState({ names: { A: '본계정', B: '부계정' } })
    })

    it('메이플 ID 마다 판이 서고, 머리에 이름과 속한 캐릭터가 적힌다', async () => {
      mockStore({ activeTab: 'shared' })

      await renderScreen()

      expect(boards()).toHaveLength(2)
      expect(within(boards()[0]).getByText('본계정')).toBeTruthy()
      expect(within(boards()[0]).getByText('가 · 다')).toBeTruthy()
      expect(within(boards()[1]).getByText('부계정')).toBeTruthy()
    })

    it('판의 관리는 그 메이플 ID 를 고르고 컨텐츠 관리를 연다', async () => {
      useTrackingModeStore.setState({ mode: 'manual' })
      const setSelectedMapleId = jest.fn()
      mockStore({ activeTab: 'shared' })
      const useStore = mockedStore.getMockImplementation()!
      mockedStore.mockImplementation(() => ({ ...(useStore as () => Store)(), setSelectedMapleId }))
      await renderScreen()

      await press(within(boards()[1]).getAllByLabelText('컨텐츠 관리')[0])

      expect(setSelectedMapleId).toHaveBeenCalledWith('B')
      expect(navigate).toHaveBeenCalledWith('ContentManage')
    })
  })
})
