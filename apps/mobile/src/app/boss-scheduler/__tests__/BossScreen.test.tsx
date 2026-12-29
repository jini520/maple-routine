// 보스 스케줄러 화면이 지키는 것을 적는다.
// **명세를 읽어 다시 쓴 것**이다.
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { useState } from 'react'
import { Dimensions } from 'react-native'

import {
  useBossSchedulerStore,
  type BossCharacterView,
  type BossSchedulerStore,
} from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule, type BossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { bossesInSection, bossKeyOfApiName } from '@maple-routine/core/lib/boss/bosses'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { INITIAL_BOSS_CATALOG, setBossCatalog } from '@maple-routine/core/lib/boss/catalog'
import type { BossCatalog } from '@maple-routine/core/types/boss-catalog'
import { WEEKLY_BOSS_CLEAR_LIMIT, type MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'

import { renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { useRefetchStaleOnFocus } from '../../../hooks/useRefetchStaleOnFocus'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { BossScreen } from '../BossScreen'

/** 시즌이 끝난 메이린을 다시 연 표. 번들은 서버가 적은 시즌 끝(2026-09-16)을 들어 지금 기간에는 안 선다. */
function withMeirinOpen(): BossCatalog {
  return {
    ...INITIAL_BOSS_CATALOG,
    bosses: INITIAL_BOSS_CATALOG.bosses.map((boss) =>
      boss.key === 'meirin' ? { ...boss, validFrom: undefined, validUntil: undefined } : boss,
    ),
  }
}

beforeEach(() => {
  setBossCatalog(withMeirinOpen())
})

afterAll(() => {
  setBossCatalog(INITIAL_BOSS_CATALOG)
})

// 이름이 `mock` 으로 시작해야 한다. babel-jest 가 `jest.mock` 팩토리 밖 변수 참조를 막는데
// 그 접두사만 예외로 통과시킨다.
const mockShowError = jest.fn()
const mockShowInfo = jest.fn()
const mockNoticeApiKeyIssue = jest.fn()
const navigate = jest.fn()
// 층이 스택이 된 뒤로 **그룹 층으로 되돌리기** 는 액션이다. 화면이 이것도 부른다.
const dispatch = jest.fn()

// 머리의 받은 시각은 회차 쿼리의 `dataUpdatedAt` 에서 온다. 이 하네스에는 쿼리 클라이언트가 없어 훅을 세운다.
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: jest.fn(() => null) }))

// 동기화 실패·파티원 수 저장 실패는 인라인 문단이 아니라 토스트다.
// 가운데 창이 자기 안에 토스트 스택을 두어 훅으로도 읽힌다. 띄운 토스트는 없다.
jest.mock('@maple-routine/core/features/toast/store', () => ({
  useToastStore: Object.assign(() => ({ toasts: [], dismiss: () => undefined }), {
    getState: () => ({ showError: mockShowError, showSuccess: jest.fn(), showInfo: mockShowInfo }),
  }),
}))

// 401·429 는 토스트가 아니라 키 재입력 진입점으로 간다.
jest.mock('@maple-routine/core/features/auth/store', () => ({
  useAuthStore: { getState: () => ({ noticeApiKeyIssue: mockNoticeApiKeyIssue }) },
}))

// 넥슨에서 받은 스케줄과 직접 적은 완료는 스토어가 아니라 `useBossSchedule` 이 낸다. 스토어에는 기기 값(파티
// 인원 · 수동 추적)과 필터만 남는다. 출처가 둘이라 목도 둘이다.
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({
  useBossSchedule: jest.fn(),
}))

jest.mock('@maple-routine/core/features/boss-scheduler/store', () => ({
  useBossSchedulerStore: jest.fn(),
  partySizeKey: (ocid: string, boss: string, difficulty: string) => `${ocid}:${boss}:${difficulty}`,
}))

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
// 만료된 회차를 다시 받는 훅은 통째로 목이다. 화면이 어느 열쇠를 넘기는지를 보려면 훅 자체를 잡아야 한다.
jest.mock('../../../hooks/useRefetchStaleOnFocus', () => ({ useRefetchStaleOnFocus: jest.fn() }))
// **로스터 조회 목도 라우트 목도 여기 없다**. 이 화면은 더 이상 피커를 열지 않고 `openPicker`
// 파라미터도 받지 않으므로 `schedule-sync` 와 `useRoute` 를 아예 부르지 않는다.
// 둘 다 설정 화면 테스트로 옮겨갔다.

const mockedSchedule = jest.mocked(useBossSchedule)
const mockedStore = jest.mocked(useBossSchedulerStore)
const mockedRefetchStaleOnFocus = jest.mocked(useRefetchStaleOnFocus)
const mockedNavigation = jest.mocked(useScreenNavigation)

type Schedule = BossSchedule
// `ReturnType<typeof useBossSchedulerStore>` 은 **`unknown` 이 된다**(zustand 의 훅이 오버로드라
// tsc 가 셀렉터 시그니처를 집는다). 스토어가 그 타입을 이미 내보내므로 그것을 그대로 쓴다.
type Store = BossSchedulerStore

/** 훅이 내는 스케줄. 렌더 사이에 바뀌지 않는 값이라 정적 목으로 충분하다. */
function mockSchedule(overrides: Partial<Schedule> = {}): Schedule {
  const schedule: Schedule = {
    status: 'idle',
    characters: [],
    error: null,
    trackedOcids: null,
    manualCompletedByOcid: {},
    // 실물은 `Promise<void>` 다. 당김 훅이 회차의 **끝** 을 기다린다.
    refresh: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  }
  mockedSchedule.mockReturnValue(schedule)
  return schedule
}

/**
 * 필터가 스토어 소유라 정적 목으로는 전환이 렌더에 반영되지 않는다.
 * 모킹된 훅도 렌더 중에 불리므로 여기서 `useState` 로 실물과 같은 "값 + 세터" 쌍을 흉내 낸다.
 */
function mockStore(overrides: Partial<Store> = {}): Store {
  const base = {
    partySizes: {},
    partyShares: {},
    manualTrackedByOcid: {},
    setPartySetting: jest.fn(),
    partyFilter: 'all' as const,
    setPartyFilter: jest.fn(),
    resetPartyFilter: jest.fn(),
    ...overrides,
  } as Store

  mockedStore.mockImplementation(() => {
    const [partyFilter, setPartyFilter] = useState(base.partyFilter)
    return { ...base, partyFilter, setPartyFilter }
  })
  return base
}

/**
 * 화면에 **선** 섹션 헤더를 위에서 아래 순서로. `['monthly', 'weekly']`.
 *
 * 무리가 비면 헤더도 안 서므로 이 배열이 곧 지금 보이는 것이다.
 */
function sectionOrder(): string[] {
  return screen
    .queryAllByTestId(/^boss-section-header-/)
    .map((node) => String(node.props.testID).replace('boss-section-header-', ''))
}

/** 그 무리 묶음 제목 안의 글자들을 앞에서부터. 제목 · 수 · 배지가 따로 선다. */
function headerTexts(cycle: 'weekly' | 'monthly'): string[] {
  return within(screen.getByTestId(`boss-section-header-${cycle}`))
    .queryAllByText(/.+/)
    .map((node) => String(node.props.children))
}

function character(overrides: Partial<BossCharacterView> = {}): BossCharacterView {
  return {
    ocid: 'ocid-1',
    characterName: '캐릭터1',
    weeklyBosses: [],
    monthlyBosses: [],
    weeklyBossClearCount: null,
    weeklyBossClearLimitCount: null,
    isStale: false,
    syncedAt: null,
    error: null,
    ...overrides,
  }
}

/** 참조 데이터의 보스 이름에서 key. 목록을 이름으로 뽑는 케이스가 쓴다. */
const keyOf = (name: string): string => bossKeyOfApiName(name) ?? name

// 보스 이름·난이도는 **참조 데이터에 실재하는 것만** 쓴다(게임 수치를 지어내지 않는다).
function boss(overrides: Partial<MatchedBoss> = {}): MatchedBoss {
  return {
    apiName: '자쿰',
    difficulty: 'chaos',
    cycle: 'weekly',
    isRegistered: true,
    isComplete: false,
    ownComplete: false,
    bossKey: 'zakum',
    portraitAssetId: 'zakum',
    isSeasonBoss: false,
    ...overrides,
  }
}

async function renderScreen(): Promise<ReturnType<typeof renderOverlay>> {
  return renderOverlay(<BossScreen />)
}

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

/** 글자에서 위로 올라가 실제로 눌리는 조상을 찾는 도우미. */
function button(label: string, index = 0): AtomElement {
  let node: AtomElement | null = screen.getAllByText(label)[index]
  while (node !== null && node.props.role !== 'button') node = node.parent
  if (node === null) throw new Error(`버튼을 찾지 못했다: ${label}`)
  return node
}

/** 스크롤 셸에 붙은 당겨서 새로고침 컨트롤. */
function refreshControl(): { refreshing: boolean; onRefresh: () => void } {
  return screen.getByTestId('screen-scroll').props.refreshControl.props
}

beforeEach(() => {
  mockShowError.mockClear()
  mockShowInfo.mockClear()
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

// 고른 캐릭터는 `useCharacterSelectionStore` 의 보스 칸이 갖는다.
// 실물 스토어라 값이 파일 안에서 넘어가므로 테스트마다 되돌린다.
beforeEach(() => {
  useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: null } })
})

/** 비율을 안 쓰는 파티. 스테퍼만 눌렀을 때 함께 실려 가는 값이다. */
const NO_SHARES = {
  crystalMyShare: null,
  crystalSharesTotal: null,
  splitFeePercent: null,
}

describe('BossScreen: 빈 상태와 마운트', () => {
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
// 피커를 여는 파라미터를 받던 자리도 그리로 옮겨갔다(`SettingsScreen.test.tsx`).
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
    expect(screen.queryByTestId('character-tracking-picker-modal')).toBeNull()
  })
})

describe('BossScreen: 목록', () => {
  const withBosses = (): Schedule =>
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: [
            boss(),
            boss({ apiName: '매그너스', bossKey: 'magnus', difficulty: 'hard', isRegistered: false }),
          ],
          monthlyBosses: [
            boss({
              apiName: '검은 마법사',
              bossKey: 'black_mage',
              difficulty: 'hard',
              cycle: 'monthly',
              portraitAssetId: 'blackMage',
              isComplete: true,
              ownComplete: true,
            }),
          ],
          weeklyBossClearCount: 0,
          weeklyBossClearLimitCount: 12,
        }),
      ],
    })

  // 탭이 없다. 한 목록에 월간이 먼저 서고 주간이 뒤따르며, 무리마다
  // 섹션 헤더가 붙는다.
  it('탭 없이 월간·주간이 한 목록에 서고, 등록된 보스만 보인다', async () => {
    withBosses()

    await renderScreen()

    expect(screen.getByText('검은 마법사')).toBeTruthy()
    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.getByText('카오스')).toBeTruthy()
    expect(screen.queryByText('매그너스')).toBeNull()
    // 탭 버튼이 있던 자리는 이제 섹션 헤더다. 누르는 것이 아니라 읽는 것이다.
    expect(screen.queryByRole('button', { name: '월간' })).toBeNull()
  })

  // 화면에 그려진 순서를 직접 못 박는다. **둘 다 보인다** 만으로는 위아래가 안 잡힌다.
  it('월간 무리가 주간 무리보다 위에 있다', async () => {
    withBosses()

    await renderScreen()

    expect(sectionOrder()).toEqual(['monthly', 'weekly'])
  })

  // 12 는 주간 한도라 그 수가 어느 무리의 것인지 제목이 대신 말한다. 컨텐츠 스케줄러의 묶음 수와 같은 자리 · 같은 모양이다.
  // 넥슨이 주는 처치 수는 주간 한도뿐이라 `월간` 에는 수가 없다. 처치 수는 앱이 동기화 결과에서 센다.
  it('`주간` 묶음 제목 옆에 처치 수/한도가 서고 `월간` 에는 수가 없다', async () => {
    withBosses()

    await renderScreen()

    expect(headerTexts('weekly')).toEqual(['주간', '0/12'])
    expect(headerTexts('monthly')).toEqual(['월간'])
  })

  it('완료된 보스에만 완료 배지가 붙는다', async () => {
    withBosses()

    await renderScreen()

    // 검마만 완료다(위 fixture). 자쿰은 미완료라 배지가 하나뿐이다.
    expect(screen.getAllByText('완료')).toHaveLength(1)
  })

  // 미등록이어도 완료된 보스는 목록에 남는다(게임에서 지웠어도 잡은 것은 사실).
  it('미등록이어도 완료된 보스는 카드로 표시된다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: [
            boss({ apiName: '자쿰', bossKey: 'zakum', isRegistered: false, isComplete: true }),
            boss({ apiName: '매그너스', bossKey: 'magnus', difficulty: 'hard', isRegistered: false }),
          ],
        }),
      ],
    })

    await renderScreen()

    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.queryByText('매그너스')).toBeNull()
  })

  // 캐시가 있으면 재검증 중에도 계속 보여준다(셸 승계 카드는 보여줄 게 없을 때만).
  it('status 가 loading 이어도 캐시된 목록이 있으면 로딩 대신 목록을 보여준다', async () => {
    mockSchedule({ status: 'loading', trackedOcids: ['ocid-1'], characters: [character({ weeklyBosses: [boss()] })] })

    await renderScreen()

    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.queryByText('불러오고 있어요')).toBeNull()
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

// 판정은 화면이 아니라 `isChallengersWorld` 가 한다.
describe('BossScreen: 챌린저스 시즌 보스 배지', () => {
  const seasonBoss = (overrides: Partial<MatchedBoss> = {}): MatchedBoss =>
    boss({
      apiName: '시즌 보스 메이린',
      bossKey: 'meirin',
      difficulty: 'hard',
      portraitAssetId: 'maerin',
      isSeasonBoss: true,
      isRegistered: false,
      ...overrides,
    })

  // 배지는 `주간` 헤더에 얹히고 그 헤더는 카드가 한 장이라도 있어야 선다. 시즌 보스는 미등록이라
  // 카드로 안 서므로 등록된 주간 보스를 함께 둔다.
  const withWorld = (worldKey: string | undefined, bosses: MatchedBoss[]): void => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ worldKey, weeklyBosses: [boss(), ...bosses] })],
    })
  }

  // 리프하면 챌린저스 때 등록이 넘어와 일반 월드 캐릭터에 메이린이 등록된 채로 온다(2026-09-17 제보).
  it('일반 월드 캐릭터는 시즌 보스가 등록돼 있어도 카드가 안 선다', async () => {
    withWorld('elysium', [seasonBoss({ isRegistered: true })])

    await renderScreen()

    expect(screen.queryByText('시즌 보스 메이린')).toBeNull()
  })

  // 시즌 배지는 진행 수가 아니라 시즌 보스를 잡았는지라 흐린 수로 바꾸지 않고 제목 줄 끝에 배지로 남는다.
  it('챌린저스 월드면 등록 여부와 무관하게 season 배지를 `주간` 제목 줄에 보여준다', async () => {
    withWorld('challengers_2', [seasonBoss()])

    await renderScreen()

    expect(within(screen.getByTestId('boss-section-header-weekly')).getByText('season 미완료')).toBeTruthy()
  })

  // 빈 무리는 헤더도 걷는다. 배지가 있어도 예외를 안 둔다. 검마만 등록한 챌린저스 캐릭터가 그
  // 경우이고, 처치 수와 시즌 완료는 사실이지만 그것을 실을 헤더가 없다.
  it('주간 카드가 0장이면 배지가 있어도 `주간` 헤더를 걷는다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          worldKey: 'challengers_2',
          // 미등록·미완료라 카드로는 안 선다.
          weeklyBosses: [seasonBoss()],
          monthlyBosses: [
            boss({
              apiName: '검은 마법사',
              bossKey: 'black_mage',
              difficulty: 'hard',
              cycle: 'monthly',
              portraitAssetId: 'blackMage',
              isRegistered: true,
            }),
          ],
          weeklyBossClearCount: 0,
          weeklyBossClearLimitCount: 12,
        }),
      ],
    })

    await renderScreen()

    expect(sectionOrder()).toEqual(['monthly'])
    expect(screen.queryByText(/^\d+\/12$/)).toBeNull()
    expect(screen.queryByText('season 미완료')).toBeNull()
    expect(screen.queryByText('시즌 보스 메이린')).toBeNull()
  })

  it('시즌 보스가 완료됐으면 배지가 완료를 말한다', async () => {
    withWorld('challengers', [seasonBoss({ isComplete: true })])

    await renderScreen()

    expect(screen.getByText('season 완료')).toBeTruthy()
  })

  it('일반 월드면 시즌 보스 항목이 있어도 배지가 없다', async () => {
    withWorld('scania', [seasonBoss()])

    await renderScreen()

    expect(screen.queryByText(/season/)).toBeNull()
  })

  // 월드를 모르는 구버전 캐시는 비-챌린저스로 취급한다. 관리 페이지의 목록 판정과 같아야 한다.
  it('월드를 모르면 배지가 없다', async () => {
    withWorld(undefined, [seasonBoss()])

    await renderScreen()

    expect(screen.queryByText(/season/)).toBeNull()
  })

  it('챌린저스 월드여도 시즌 보스 항목이 없으면 배지가 없다', async () => {
    withWorld('challengers', [])

    await renderScreen()

    expect(screen.queryByText(/season/)).toBeNull()
  })
})

describe('BossScreen: 재조회', () => {
  const loaded = (status: Schedule['status'] = 'loaded'): Schedule =>
    mockSchedule({ status, trackedOcids: ['ocid-1'], characters: [character({ weeklyBosses: [boss()] })] })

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

})

describe('BossScreen: 갱신 시각', () => {
  // **자리는 지킨다.** 값이 들어오는 순간 줄이 생기면 헤더가 16 만큼 내려앉고 그 아래 화면
  // 전체가 한 번 밀린다. 콜드 스타트 첫 진입에서 실제로 일어난다.
  it('받은 적이 없으면 글자만 빈다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ weeklyBosses: [boss()] })],
    })
    await renderScreen()

    expect(screen.getByTestId('data-freshness')).toHaveTextContent('')
  })
})

describe('BossScreen: 실패의 목적지', () => {
  const failWith = (error: Schedule['error']): Schedule =>
    mockSchedule({ status: 'error', error, trackedOcids: ['ocid-1'], characters: [character()] })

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
    const schedule = failWith({ kind: 'network' })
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

describe('BossScreen: 솔로/파티 필터', () => {
  const 스우 = boss({ apiName: '스우', bossKey: 'lotus', difficulty: 'hard', portraitAssetId: 'lucid' })

  const withFilterFixture = (): void => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ weeklyBosses: [boss(), 스우] })],
    })
    // 자쿰만 4인 파티. 나머지는 설정이 없어 솔로로 친다.
    mockStore({ partySizes: { 'ocid-1:zakum:chaos': 4 } })
  }

  it('파티원 2인 이상 설정된 카드에만 "n인" 배지가 붙는다', async () => {
    withFilterFixture()

    await renderScreen()

    expect(screen.getByText('4인')).toBeTruthy()
    expect(screen.queryByText('1인')).toBeNull()
  })

  it('필터를 "파티"로 고르면 2인 이상만 남는다', async () => {
    withFilterFixture()
    await renderScreen()

    await press(button('파티'))

    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.queryByText('스우')).toBeNull()
  })

  it('필터를 "솔로"로 고르면 미설정·1인만 남는다', async () => {
    withFilterFixture()
    await renderScreen()

    await press(button('솔로'))

    expect(screen.getByText('스우')).toBeTruthy()
    expect(screen.queryByText('자쿰')).toBeNull()
  })

  // 목록이 하나라 필터도 하나다. `파티` 를 고르면
  // 두 무리 모두에 걸린다(전에는 주간 필터가 월간 목록을 건드리지 않았다).
  it('필터 하나가 두 무리에 함께 걸린다', async () => {
    mockStore({ partySizes: { 'ocid-1:zakum:chaos': 4 } })
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: [boss(), 스우],
          monthlyBosses: [
            boss({
              apiName: '검은 마법사',
              bossKey: 'black_mage',
              difficulty: 'hard',
              cycle: 'monthly',
              portraitAssetId: 'blackMage',
            }),
          ],
        }),
      ],
    })
    await renderScreen()

    await press(button('파티'))

    // 자쿰만 파티 설정(4인)이 있다. 검마와 스우는 미설정이라 솔로로 취급돼 함께 사라진다.
    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.queryByText('검은 마법사')).toBeNull()
    expect(screen.queryByText('스우')).toBeNull()
    // 무리가 비면 그 헤더도 함께 사라진다.
    expect(sectionOrder()).toEqual(['weekly'])
  })

  // 보스가 0건인 빈 상태와 **다른 문구·다른 CTA** 다.
  it('필터 결과가 0개면 필터 빈 상태를 보여주고 CTA 가 필터를 되돌린다', async () => {
    // 파티 설정이 하나도 없으므로 "파티" 필터의 결과가 0이다. 보스 자체는 있다.
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ weeklyBosses: [boss(), 스우] })],
    })
    await renderScreen()

    await press(button('파티'))

    expect(screen.getByText('이 조건에 해당하는 보스가 없습니다')).toBeTruthy()
    // 보스가 0건인 빈 상태의 문구가 아니다.
    expect(screen.queryByText('등록된 보스가 없습니다')).toBeNull()

    await press(button('필터 초기화'))

    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.queryByText('이 조건에 해당하는 보스가 없습니다')).toBeNull()
  })
})

// `주간` 헤더는 카드가 한 장이라도 설 때만 선다. 헤더가 없으면 거기 얹히는 `n/12`·시즌 배지도 없다.
// 필터가 비운 자리에 헤더만 서면 걸러진 카드가 아직 거기 있는 것으로 읽힌다.
// 고른 캐릭터와 필터는 보스 스케줄러에 있는 동안만 남는다. 페이지를 떠나면 탭 화면을 새로 마운트하므로 언마운트가 곧 떠날 때다.
describe('BossScreen: 페이지를 떠날 때', () => {
  it('언마운트하면 보스 칸을 비우고 필터를 전체로 돌린다. 컨텐츠 칸은 둔다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1', 'ocid-2'],
      characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })],
    })
    const store = mockStore()
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'ocid-1', boss: null } })
    const view = await renderScreen()
    await press(screen.getAllByTestId('character-portrait')[1])
    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBe('ocid-2')
    expect(store.resetPartyFilter).not.toHaveBeenCalled()

    await act(async () => {
      view.unmount()
    })

    expect(useCharacterSelectionStore.getState().selectedOcidByPage).toEqual({ content: 'ocid-1', boss: null })
    expect(store.resetPartyFilter).toHaveBeenCalledTimes(1)
  })
})

describe('BossScreen: 주간 헤더가 서는 조건', () => {
  const 검마 = boss({
    apiName: '검은 마법사',
    bossKey: 'black_mage',
    difficulty: 'hard',
    cycle: 'monthly',
    portraitAssetId: 'blackMage',
  })

  // 검마만 4인 파티다. `파티` 를 고르면 주간이 통째로 걸러지고 월간 카드만 남는다.
  const withWeeklyHiddenByFilter = (): void => {
    mockStore({ partySizes: { 'ocid-1:black_mage:hard': 4 } })
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          worldKey: 'challengers_2',
          weeklyBosses: [boss()],
          monthlyBosses: [검마],
          weeklyBossClearCount: 0,
          weeklyBossClearLimitCount: 12,
        }),
      ],
    })
  }

  it('필터가 주간 보스를 전부 가리면 `주간` 헤더와 n/12 배지가 사라진다', async () => {
    withWeeklyHiddenByFilter()
    await renderScreen()

    await press(button('파티'))

    expect(screen.getByText('검은 마법사')).toBeTruthy()
    expect(sectionOrder()).toEqual(['monthly'])
    expect(screen.queryByText(/^\d+\/12$/)).toBeNull()
  })

  it('필터를 `전체` 로 되돌리면 헤더와 배지가 다시 선다', async () => {
    withWeeklyHiddenByFilter()
    await renderScreen()
    await press(button('파티'))

    await press(button('전체'))

    expect(sectionOrder()).toEqual(['monthly', 'weekly'])
    expect(within(screen.getByTestId('boss-section-header-weekly')).getByText('0/12')).toBeTruthy()
  })

  it('필터가 전부 가려 빈 상태가 서면 그 밑에도 `주간` 헤더가 없다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      // 파티 설정이 하나도 없어 `파티` 필터의 결과가 0이다.
      characters: [
        character({
          worldKey: 'challengers_2',
          weeklyBosses: [boss()],
          weeklyBossClearCount: 0,
          weeklyBossClearLimitCount: 12,
        }),
      ],
    })
    await renderScreen()

    await press(button('파티'))

    expect(screen.getByText('이 조건에 해당하는 보스가 없습니다')).toBeTruthy()
    expect(sectionOrder()).toEqual([])
    expect(screen.queryByText(/^\d+\/12$/)).toBeNull()
  })

  it('추적·등록된 보스가 0건이면 배지가 있어도 헤더가 없다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          worldKey: 'challengers_2',
          weeklyBossClearCount: 0,
          weeklyBossClearLimitCount: 12,
        }),
      ],
    })

    await renderScreen()

    expect(screen.getByText('등록된 보스가 없습니다')).toBeTruthy()
    expect(sectionOrder()).toEqual([])
    expect(screen.queryByText(/^\d+\/12$/)).toBeNull()
  })
})

// 보스 스케줄러에서 바로 보스 관리로 간다. 자동 모드에서도 보스 관리는 파티 인원을 정하는 곳이라 두 모드 모두 선다.
describe('BossScreen: 머리의 보스 관리 버튼', () => {
  // 머리 글자는 `관리` 로 짧고, 스크린 리더는 버튼 이름만 읽으므로 이름에 무엇의 관리인지 남는다.
  it('자동 모드에서도 머리의 "관리" 를 누르면 보스 관리 화면을 연다. 스크린 리더 이름은 "보스 관리"다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    await renderScreen()

    expect(screen.getByText('관리')).toBeTruthy()
    await press(screen.getByLabelText('보스 관리'))

    expect(navigate).toHaveBeenCalledWith('BossManage')
  })
})

describe('BossScreen: 빈 상태 문구', () => {
  it('자동 모드는 게임 등록을 안내하고 CTA 가 없다. 목적지가 앱 밖이다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })

    await renderScreen()

    expect(screen.getByText('등록된 보스가 없습니다')).toBeTruthy()
    // 자동 모드에는 CTA 가 없다. 머리 버튼의 글자는 `관리` 라 "보스 관리" 글자는 화면에 없다.
    expect(screen.queryByText('보스 관리')).toBeNull()
  })

  it('수동 모드는 "보스 관리" CTA 를 주고, 누르면 보스 관리 화면을 연다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    await renderScreen()

    expect(screen.getByText('추적할 보스가 없습니다')).toBeTruthy()
    await press(button('보스 관리'))

    expect(navigate).toHaveBeenCalledWith('BossManage')
  })

  // 캐시 우선 표시 중(`isStale`)에는 자동 모드에서 "없다"고 단정하지 않는다.
  it('자동 모드에서 isStale 이면 빈 상태 문구를 그리지 않는다', async () => {
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character({ isStale: true })] })

    await renderScreen()

    expect(screen.queryByText('등록된 보스가 없습니다')).toBeNull()
  })
})

describe('BossScreen: 카드 탭 → 파티 인원 모달', () => {
  const opened = async (overrides: Partial<Store> = {}): Promise<Store> => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ weeklyBosses: [boss()] })],
    })
    const store = mockStore(overrides)
    await renderScreen()
    await press(screen.getByLabelText('자쿰 파티 설정'))
    return store
  }

  it('보스 카드를 탭하면 파티 인원 모달이 열린다', async () => {
    await opened()

    expect(screen.getByTestId('party-size-modal')).toBeTruthy()
  })

  // 설정은 앞으로 적힐 기록의 약속이라, 받는 금액은 이번 기간의 결정석 가격으로 센다.
  it('모달의 받는 금액은 이번 기간의 결정석 가격으로 센다', async () => {
    await opened()

    const price = currentCrystalPriceMeso('zakum', 'chaos', 'weekly', new Date())
    expect(price).not.toBeNull()
    expect(screen.getByTestId('party-payout')).toHaveTextContent(`${(price ?? 0).toLocaleString()} 메소`)
  })

  // 파티 인원은 완료 여부와 무관한 상시 데이터다.
  it('완료된 보스도 탭할 수 있다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ weeklyBosses: [boss({ isComplete: true })] })],
    })
    await renderScreen()

    await press(screen.getByLabelText('자쿰 파티 설정'))

    expect(screen.getByTestId('party-size-modal')).toBeTruthy()
  })

  // 새 보스가 나왔는데 보스 표를 아직 못 고쳤다. 카드는 API 원문으로 서지만 파티 설정을 저장할 key 가 없다.
  it('보스 표에 없는 보스는 API 이름으로 서고 카드를 누를 수 없다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [character({ weeklyBosses: [boss({ apiName: '새로운 보스', bossKey: null, portraitAssetId: null })] })],
    })
    await renderScreen()

    expect(screen.getByText('새로운 보스')).toBeTruthy()
    expect(screen.queryByLabelText('새로운 보스 파티 설정')).toBeNull()

    await press(screen.getByLabelText('새로운 보스'))

    expect(screen.queryByTestId('party-size-modal')).toBeNull()
  })

  it('적용을 누르면 그 (보스, 난이도)로 setPartySetting 를 부른다', async () => {
    const store = await opened()

    await press(screen.getByLabelText('자쿰 파티원 수 증가'))
    await press(screen.getByText('적용'))

    expect(store.setPartySetting).toHaveBeenCalledWith('ocid-1', 'zakum', 'chaos', { partySize: 2, shares: NO_SHARES }, false)
  })

  // 적용을 눌러야만 쓴다(사용자 결정). 고르개를 만지는 동안은 아무것도 안 나간다.
  it('적용 전에는 저장하지 않는다', async () => {
    const store = await opened()

    await press(screen.getByLabelText('자쿰 파티원 수 증가'))

    expect(store.setPartySetting).not.toHaveBeenCalled()
  })

  it('저장이 실패하면 관리 페이지와 같은 문구로 토스트를 띄운다', async () => {
    await opened({ setPartySetting: jest.fn(async () => Promise.reject(new Error('boom'))) as Store['setPartySetting'] })

    await press(screen.getByLabelText('자쿰 파티원 수 증가'))
    await press(screen.getByText('적용'))

    expect(mockShowError).toHaveBeenCalledWith('파티원 수를 저장하지 못했습니다')
  })

  // 먼저 닫으면 실패했을 때 고친 인원이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
  describe('서버 답을 기다리는 적용', () => {
    it('창은 서버가 받은 뒤에 닫힌다', async () => {
      let release: () => void = () => undefined
      await opened({ setPartySetting: jest.fn(() => new Promise<void>((resolve) => (release = resolve))) as Store['setPartySetting'] })

      await press(screen.getByText('적용'))

      expect(screen.getByTestId('party-size-modal-apply').props.accessibilityState).toMatchObject({ busy: true })

      await act(async () => release())

      expect(screen.queryByTestId('party-size-modal')).toBeNull()
    })

    it('서버가 받지 않으면 창을 연 채로 둔다', async () => {
      await opened({ setPartySetting: jest.fn(async () => Promise.reject(new ManualSaveError('failed'))) as Store['setPartySetting'] })

      await press(screen.getByText('적용'))

      expect(screen.getByTestId('party-size-modal')).toBeTruthy()
      expect(mockShowError).toHaveBeenCalledWith('파티원 수를 저장하지 못했습니다')
    })

    // 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠다.
    it('다른 기기 때문에 거절되면 문구 없이 닫는다', async () => {
      await opened({
        setPartySetting: jest.fn(async () => Promise.reject(new ManualSaveError('rejected', 'record_deleted'))) as Store['setPartySetting'],
      })

      await press(screen.getByText('적용'))

      expect(screen.queryByTestId('party-size-modal')).toBeNull()
      expect(mockShowError).not.toHaveBeenCalled()
    })
  })

  it('닫기를 누르면 모달이 사라진다', async () => {
    await opened()

    await press(screen.getByLabelText('닫기'))

    expect(screen.queryByTestId('party-size-modal')).toBeNull()
  })

  // 자동 모드의 난이도 전환은 멤버십이 아니라 "편집 대상" 전환이다.
  // 자쿰은 참조표에 카오스 하나뿐이라 고르개에 고를 것이 없다. 셋을 가진 스우로 연다.
  it('자동 모드에서 난이도를 바꿔도 멤버십 API 를 부르지 않고 그 난이도의 인원을 편집한다', async () => {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: [
            boss({ apiName: '스우', bossKey: 'lotus', difficulty: 'hard', portraitAssetId: 'lucid' }),
          ],
        }),
      ],
    })
    const store = mockStore()
    await renderScreen()
    await press(screen.getByLabelText('스우 파티 설정'))

    await press(screen.getByLabelText('스우 난이도 하드, 눌러서 바꾸기'))
    await press(screen.getByLabelText('스우 익스트림'))

    expect(store.setPartySetting).not.toHaveBeenCalled()

    // 편집 대상이 옮겨졌다는 증거. 이제 적용이 그 난이도로 저장한다. 자동 모드라 추적 목록은 옮기지 않는다.
    await press(screen.getByLabelText('스우 파티원 수 증가'))
    await press(screen.getByText('적용'))
    expect(store.setPartySetting).toHaveBeenCalledWith('ocid-1', 'lotus', 'extreme', { partySize: 2, shares: NO_SHARES }, false)
  })

  it('수동 모드에서 난이도를 바꾸면 파티 설정과 같은 저장에서 멤버십을 교체한다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    const store = mockStore({
      manualTrackedByOcid: {
        'ocid-1': [{ kind: 'boss', bossKey: 'lotus', difficulty: 'hard' }],
      },
    })
    await renderScreen()

    await press(screen.getByLabelText('스우 파티 설정'))
    await press(screen.getByLabelText('스우 난이도 하드, 눌러서 바꾸기'))
    await press(screen.getByLabelText('스우 노멀'))
    await press(screen.getByText('적용'))

    expect(store.setPartySetting).toHaveBeenCalledTimes(1)
    expect(store.setPartySetting).toHaveBeenCalledWith('ocid-1', 'lotus', 'normal', expect.anything(), true)
  })

  // 난이도도 적용에 묶인다(사용자 결정). 고르개를 만지는 것만으로 추적 목록이 바뀌면
  // 값을 보려고 눌러 본 것이 저장이 된다.
  it('수동 모드에서도 적용 전에는 멤버십을 안 바꾼다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    const store = mockStore({
      manualTrackedByOcid: {
        'ocid-1': [{ kind: 'boss', bossKey: 'lotus', difficulty: 'hard' }],
      },
    })
    await renderScreen()

    await press(screen.getByLabelText('스우 파티 설정'))
    await press(screen.getByLabelText('스우 난이도 하드, 눌러서 바꾸기'))
    await press(screen.getByLabelText('스우 노멀'))
    await press(screen.getByLabelText('닫기'))

    expect(store.setPartySetting).not.toHaveBeenCalled()
  })
})

describe('BossScreen: 수동 모드', () => {
  beforeEach(() => {
    useTrackingModeStore.setState({ mode: 'manual' })
  })

  it('게임 등록·완료와 무관하게 추적 중인 보스를 표시한다', async () => {
    mockStore({ manualTrackedByOcid: { 'ocid-1': [{ kind: 'boss', bossKey: 'lotus', difficulty: 'hard' }] } })
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      // 게임에는 자쿰이 등록돼 있지만 추적 목록에는 없다.
      characters: [character({ weeklyBosses: [boss()] })],
    })

    await renderScreen()

    expect(screen.getByText('스우')).toBeTruthy()
    expect(screen.queryByText('자쿰')).toBeNull()
  })

  it('한 번도 동기화된 적 없는 보스도 참조 테이블 cycle 로 표시한다', async () => {
    mockStore({ manualTrackedByOcid: { 'ocid-1': [{ kind: 'boss', bossKey: 'black_mage', difficulty: 'hard' }] } })
    mockSchedule({ status: 'loaded', trackedOcids: ['ocid-1'], characters: [character()] })
    await renderScreen()

    // 월간 참조표의 보스라 `월간` 무리에 선다. 탭을 누를 필요가 없다.
    expect(screen.getByText('검은 마법사')).toBeTruthy()
    expect(sectionOrder()).toEqual(['monthly'])
  })
})

// 주간 12마리를 채우면 남은 미처치 주간 보스는 `완료` 자리에 `마감`을 단다.
// 완료로 칠하지 않는 것이 핵심이다: 안 잡은 보스를 완료로 두면 그 거짓이 보스 수익의 금액이 된다.
describe('BossScreen: 주간 한도 마감 배지', () => {
  const WEEKLY_NAMES = bossesInSection('weekly').map((entry) => entry.name)
  const PENDING = WEEKLY_NAMES[0]

  /** 끝에서부터 실제로 처치한 주간 보스들. `PENDING` 과 겹치지 않게 뒤에서 뽑는다. */
  function cleared(count: number): MatchedBoss[] {
    return WEEKLY_NAMES.slice(-count).map((name) =>
      boss({
        apiName: name,
        bossKey: keyOf(name),
        difficulty: 'hard',
        isRegistered: true,
        isComplete: true,
        ownComplete: true,
      }),
    )
  }

  function withClearCount(count: number): Schedule {
    return mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: [
            boss({ apiName: PENDING, bossKey: keyOf(PENDING), difficulty: 'hard' }),
            ...cleared(count),
          ],
          weeklyBossClearCount: count,
          weeklyBossClearLimitCount: WEEKLY_BOSS_CLEAR_LIMIT,
        }),
      ],
    })
  }

  it('한도를 채우면 미처치 카드가 `마감` 배지를 단다', async () => {
    withClearCount(WEEKLY_BOSS_CLEAR_LIMIT)

    await renderScreen()

    expect(screen.getByText('마감')).toBeTruthy()
    // 처치한 열두 장은 그대로 `완료`다. 마감이 완료를 대체하지 않는다.
    expect(screen.getAllByText('완료')).toHaveLength(WEEKLY_BOSS_CLEAR_LIMIT)
  })

  it('한 마리 모자라면 마감 배지가 없다', async () => {
    withClearCount(WEEKLY_BOSS_CLEAR_LIMIT - 1)

    await renderScreen()

    expect(screen.queryByText('마감')).toBeNull()
  })

  // `완료` 자리를 대신하는 배지라 **상자가 같아야** 한다. 크기가 다르면 같은 자리에서
  // 배지가 커졌다 작아졌다 하며 카드 오른쪽 끝이 흔들린다. 색만 갈린다.
  it('마감 배지는 완료 배지와 같은 크기다', async () => {
    withClearCount(WEEKLY_BOSS_CLEAR_LIMIT)

    await renderScreen()

    // NativeWind 가 `className` 을 스타일로 컴파일하므로 **결과 스타일**을 본다. 클래스 문자열을
    // 비교하면 같은 값을 다른 표기로 쓴 것도 **다르다** 가 된다.
    const boxOf = (label: string): Record<string, unknown> => {
      const { color, backgroundColor, ...box } = screen.getAllByText(label)[0].props.style as Record<
        string,
        unknown
      >
      void color
      void backgroundColor
      return box
    }

    expect(boxOf('마감')).toEqual(boxOf('완료'))
  })
})

//  후속. 한도를 채웠으면 진행 링도 꽉 찬다. 마감은 **이번 주에 더 할
// 것이 없다** 이므로 링이 100%에 못 닿으면 링이 거짓을 말한다.
describe('BossScreen: 한도 마감과 진행 링', () => {
  const WEEKLY_NAMES = bossesInSection('weekly').map((entry) => entry.name)

  /** 링의 접근성 이름에 실린 주간 n/m. 링을 나타내는 것이 이것뿐이라 계약이 여기 있다. */
  function ringLabel(): string {
    const label = String(screen.getAllByTestId('character-portrait')[0].props.accessibilityLabel)
    return label.slice(label.indexOf('주간'))
  }

  /**
   * 이 결정이 겨누는 실제 상황. 열둘을 추적해 두고 **그중 열만** 잡은 뒤 목록 밖 둘로 한도를 채웠다.
   * 추적 목록은 열두 개 그대로이므로 링의 분모도 12다.
   */
  function withTrackedTwelveAndOutsideKills(): void {
    const tracked = WEEKLY_NAMES.slice(0, WEEKLY_BOSS_CLEAR_LIMIT)
    const outside = WEEKLY_NAMES.slice(-2)
    useTrackingModeStore.setState({ mode: 'manual' })
    mockStore({
      manualTrackedByOcid: {
        'ocid-1': tracked.map((name) => ({ bossKey: keyOf(name), kind: 'boss' as const, difficulty: 'hard' as const })),
      },
    })
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: [
            // 추적한 열둘 중 열은 잡았다.
            ...tracked.slice(0, 10).map((name) =>
              boss({
                apiName: name,
                bossKey: keyOf(name),
                difficulty: 'hard',
                isComplete: true,
                ownComplete: true,
              }),
            ),
            // 나머지 둘은 미처치.
            ...tracked.slice(10).map((name) =>
              boss({ apiName: name, bossKey: keyOf(name), difficulty: 'hard', isComplete: false }),
            ),
            // 목록 밖 둘로 한도를 채웠다. 합이 12 처치다.
            ...outside.map((name) =>
              boss({
                apiName: name,
                bossKey: keyOf(name),
                difficulty: 'hard',
                isRegistered: false,
                isComplete: true,
                ownComplete: true,
              }),
            ),
          ],
          weeklyBossClearCount: WEEKLY_BOSS_CLEAR_LIMIT,
          weeklyBossClearLimitCount: WEEKLY_BOSS_CLEAR_LIMIT,
        }),
      ],
    })
  }

  it('한도를 채우면 링이 12/12로 꽉 찬다. 마감도 **다 한 것** 이다', async () => {
    withTrackedTwelveAndOutsideKills()

    await renderScreen()

    expect(ringLabel()).toBe(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}/${WEEKLY_BOSS_CLEAR_LIMIT}`)
  })

  // 회귀 가드. 한도 전에는 미처치가 그대로 분자에서 빠진다.
  it('한도 전에는 미처치가 링에서 빠진다', async () => {
    const tracked = WEEKLY_NAMES.slice(0, WEEKLY_BOSS_CLEAR_LIMIT)
    useTrackingModeStore.setState({ mode: 'manual' })
    mockStore({
      manualTrackedByOcid: {
        'ocid-1': tracked.map((name) => ({ bossKey: keyOf(name), kind: 'boss' as const, difficulty: 'hard' as const })),
      },
    })
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: tracked
            .slice(0, 10)
            .map((name) =>
              boss({
                apiName: name,
                bossKey: keyOf(name),
                difficulty: 'hard',
                isComplete: true,
                ownComplete: true,
              }),
            ),
          weeklyBossClearCount: 10,
          weeklyBossClearLimitCount: WEEKLY_BOSS_CLEAR_LIMIT,
        }),
      ],
    })

    await renderScreen()

    expect(ringLabel()).toBe(`주간 10/${WEEKLY_BOSS_CLEAR_LIMIT}`)
  })

  // 자동 모드 목록에는 등록하지 않고 잡은 보스도 선다. 열둘을 등록하고 하나를 더 잡으면 목록은 열셋이지만 한 주에 끝낼 수 있는 것은 열둘이다.
  it('등록 밖 처치로 목록이 열셋이어도 링은 12 안에서 센다', async () => {
    const registered = WEEKLY_NAMES.slice(0, WEEKLY_BOSS_CLEAR_LIMIT)
    const outside = WEEKLY_NAMES[WEEKLY_NAMES.length - 1]
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1'],
      characters: [
        character({
          weeklyBosses: [
            ...registered.map((name) => boss({ apiName: name, bossKey: keyOf(name), difficulty: 'hard' })),
            boss({ apiName: outside, bossKey: keyOf(outside), difficulty: 'hard', isRegistered: false, isComplete: true, ownComplete: true }),
          ],
          weeklyBossClearCount: 1,
          weeklyBossClearLimitCount: WEEKLY_BOSS_CLEAR_LIMIT,
        }),
      ],
    })

    await renderScreen()

    expect(ringLabel()).toBe(`주간 1/${WEEKLY_BOSS_CLEAR_LIMIT}`)
  })
})

const 원래_창 = { window: Dimensions.get('window'), screen: Dimensions.get('screen') }

/** 창 크기를 바꾼다. 그린 뒤에 부르면 화면을 돌린 것이다. */
async function 창(width: number, height: number): Promise<void> {
  const size = { width, height, scale: 2, fontScale: 1 }
  await act(async () => Dimensions.set({ window: size, screen: size }))
}

describe('BossScreen: 태블릿', () => {
  afterEach(async () => {
    await act(async () => Dimensions.set(원래_창))
  })

  /** 자쿰 · 스우 · 매그너스인 첫째와 자쿰 하나인 둘째 */
  function withTwo(second: Partial<BossCharacterView> = {}): void {
    mockSchedule({
      status: 'loaded',
      trackedOcids: ['ocid-1', 'ocid-2'],
      characters: [
        character({
          weeklyBosses: [
            boss(),
            boss({ apiName: '스우', bossKey: 'lotus', portraitAssetId: 'lotus', difficulty: 'hard' }),
            boss({ apiName: '매그너스', bossKey: 'magnus', portraitAssetId: 'magnus', difficulty: 'hard' }),
          ],
        }),
        character({ ocid: 'ocid-2', characterName: '캐릭터2', weeklyBosses: [boss()], ...second }),
      ],
    })
  }

  const boards = (): AtomElement[] => screen.getAllByTestId('scheduler-board')

  it('레일 대신 캐릭터마다 판이 서고, 카드는 세로에서 두 열 · 돌리면 세 열이다', async () => {
    await 창(820, 1180)
    withTwo()
    await renderScreen()
    const firstRow = (): AtomElement => within(boards()[0]).getAllByTestId('scheduler-board-cards-row')[0]

    expect(screen.queryByTestId('character-rail')).toBeNull()
    expect(boards()).toHaveLength(2)
    expect(within(boards()[1]).getByText('캐릭터2')).toBeTruthy()
    expect(within(boards()[1]).queryByLabelText('스우 파티 설정')).toBeNull()
    expect(firstRow().children).toHaveLength(2)

    await 창(1180, 820)

    expect(firstRow().children).toHaveLength(3)
  })

  // 판마다 캐릭터가 달라 모달이 누른 판의 캐릭터를 들어야 한다. 고른 캐릭터로 저장하면 첫 캐릭터의 파티가 바뀐다.
  it('둘째 판의 카드에서 연 파티 모달은 둘째 캐릭터의 설정을 고친다', async () => {
    await 창(820, 1180)
    const store = mockStore({ partySizes: { 'ocid-2:zakum:chaos': 3 } })
    withTwo()
    await renderScreen()

    await press(within(boards()[1]).getByLabelText('자쿰 파티 설정'))
    await press(screen.getByLabelText('자쿰 파티원 수 증가'))
    await press(screen.getByText('적용'))

    expect(store.setPartySetting).toHaveBeenCalledWith('ocid-2', 'zakum', 'chaos', { partySize: 4, shares: NO_SHARES }, false)
  })

  it('화면을 돌려도 열어 둔 파티 모달이 남는다', async () => {
    await 창(820, 1180)
    withTwo()
    await renderScreen()
    await press(within(boards()[1]).getByLabelText('자쿰 파티 설정'))

    await 창(1180, 820)

    expect(screen.getByTestId('party-size-modal')).toBeTruthy()
  })

  it('판의 관리는 그 캐릭터의 보스 관리를 연다', async () => {
    await 창(820, 1180)
    withTwo()
    await renderScreen()

    await press(within(boards()[1]).getByLabelText('보스 관리'))

    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBe('ocid-2')
    expect(navigate).toHaveBeenCalledWith('BossManage')
  })

  it('필터에 걸리는 보스가 없는 판에만 필터 빈 상태가 선다', async () => {
    await 창(820, 1180)
    mockStore({ partyFilter: 'party', partySizes: { 'ocid-1:zakum:chaos': 2 } })
    withTwo()

    await renderScreen()

    expect(within(boards()[0]).getByLabelText('자쿰 파티 설정')).toBeTruthy()
    expect(within(boards()[1]).getByText('이 조건에 해당하는 보스가 없습니다')).toBeTruthy()
  })

  it('조회할 수 없는 캐릭터의 판에만 안내가 선다', async () => {
    await 창(820, 1180)
    withTwo({ error: { kind: 'characterUnavailable' } })

    await renderScreen()

    expect(within(boards()[1]).getByText('이 캐릭터는 조회할 수 없습니다')).toBeTruthy()
    expect(within(boards()[0]).getByLabelText('자쿰 파티 설정')).toBeTruthy()
  })
})
