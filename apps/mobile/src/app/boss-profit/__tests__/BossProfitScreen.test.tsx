// 보스 수익 화면. 카드 안쪽 케이스는 `CharacterAccordion.test.tsx` 가 갖는다.
//
// 이 파일이 보지 않는 것 넷. 구조가 대신 지키거나 RN 에 그 자리가 없다.
//
// ① **당김 제스처 자체**(임계 넘김 · 목록 `transform`). OS 가 갖는다. 이 파일은 당김이 층의
//    다시 불러오기를 부르는가와 언제 도는가만 본다.
// ② **헤더 높이 실측**. 헤더가 셸의 `header` 로 스크롤 흐름 안에 들어가 잴 것이 없다.
// ③ **중첩 sticky 오프셋**. 화면에 고정되는 영역을 두지 않는다(`src/__tests__/sticky-policy.test.ts`).
// ④ **하위 페이지를 오가도 언마운트되지 않는가**. 루트 스택 push 라 구조가 지킨다.
import { act, fireEvent, within } from '@testing-library/react-native'
import { render } from '@testing-library/react-native'
import { Dimensions, ScrollView } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import itemsData from '@maple-routine/core/__fixtures__/game-data/items.json'
import { useBossProfitPeriod, type BossProfitPeriod } from '@maple-routine/core/features/boss-profit/period-query'
import type { PeriodSnapshot } from '@maple-routine/core/features/boss-profit/period-snapshot'
import { useBossProfitRound, type BossProfitRound } from '@maple-routine/core/features/boss-profit/round-view'
import {
  useBossProfitStore,
  type BossProfitRow,
  type BossProfitStore,
  type BossProfitWeeklySubtotal } from '@maple-routine/core/features/boss-profit/store'
import { resetNexonMaintenanceForTest, useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { QuerySubscribedContext } from '@maple-routine/core/features/query/subscription'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRefetchStaleOnFocus } from '../../../hooks/useRefetchStaleOnFocus'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useCharacterProfiles, useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { getAdjacentPeriodKey, getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { bossesInSection, bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { clearCountUpMemory } from '../../../hooks/useCountUp'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import { PortalProvider } from '@gorhom/portal'

import { leavePage } from '../../../components/__tests__/leave-page'
import { TestPage } from '../../../components/__tests__/TestPage'
import { flattenStyle, 테스트_안전영역 } from '../../../components/__tests__/render-atom'
import { BottomBarOverlayHost } from '../../../components/organisms/BottomBar/BottomBarOverlay'
import { FAB_CONTENT_GAP_PX, FAB_SPACE_PX } from '../../../lib/fab-metrics'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { setHapticsPort } from '@maple-routine/core/native/ports'
import { ThemeProvider } from '../../../theme/ThemeProvider'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { useUnpricedDropCount } from '@maple-routine/core/features/boss-profit/use-unpriced-drop-count'
import { BossProfitScreen } from '../BossProfitScreen'

// 이름이 `mock` 으로 시작해야 한다. babel-jest 가 `jest.mock` 팩토리 밖 변수 참조를 막는데 그
// 접두사만 예외로 통과시킨다.
const mockShowError = jest.fn()
const mockNoticeApiKeyIssue = jest.fn()
const navigate = jest.fn()
// 층이 스택이 된 뒤로 **그룹 층으로 되돌리기** 는 액션이다. 화면이 이것도 부른다.
const dispatch = jest.fn()

// 당김은 층의 다시 불러오기에 부탁한다. 층은 진행률만 들고 기록은 쿼리가 든다.
const mockLedgerReload = jest.fn()
// 직접 완료를 연 보스는 쿼리 캐시에서 온다. 이 테스트는 프로바이더 없이 그리므로 값만 돌려준다.
jest.mock('@maple-routine/core/features/manual-completion/query', () => ({ useManualCompletionBosses: jest.fn(() => null) }))
jest.mock('@maple-routine/core/features/ledger/useLedgerData', () => ({
  useLedgerData: () => ({
    status: 'ready',
    collecting: false,
    reload: mockLedgerReload,
    requestDateRange: jest.fn(),
  }),
}))

jest.mock('@maple-routine/core/features/toast/store', () => ({
  useToastStore: {
    getState: () => ({ showError: mockShowError, showSuccess: jest.fn(), showInfo: jest.fn() }) } }))

// 401 은 토스트가 아니라 키 무효화 진입점으로 간다(이 화면에는 로스터 조회가
// 없어 동기화 경로 하나뿐이다).
jest.mock('@maple-routine/core/features/auth/store', () => ({
  useAuthStore: { getState: () => ({ noticeApiKeyIssue: mockNoticeApiKeyIssue }) } }))

// 스토어에는 보던 탭 · 기간과 쓰기만 남았다. `dropRowKey` 는 본문(`AccordionBody`)이 쓰는 순수 함수라 실물과
// 같은 문자열을 낸다.
jest.mock('@maple-routine/core/features/boss-profit/store', () => ({
  useBossProfitStore: jest.fn(),
  dropRowKey: (ocid: string, bossKey: string, difficulty: string, periodKey: string) =>
    `${ocid}|${bossKey}|${difficulty}|${periodKey}` }))

// 기간의 값 · 회차의 실패 · 추적 목록은 쿼리 캐시에서 온다. 셋 다 훅째 세운다. 쿼리가 값을 만드는 규칙은
// `period-query.spec` · `round-view` 가 본다.
jest.mock('@maple-routine/core/features/boss-profit/period-query', () => ({ useBossProfitPeriod: jest.fn() }))
jest.mock('@maple-routine/core/features/boss-profit/round-view', () => ({ useBossProfitRound: jest.fn() }))
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  useTrackedOcids: jest.fn(),
  useCharacterProfiles: jest.fn(() => ({})),
}))
jest.mock('@maple-routine/core/features/server-sync/record-summary', () => ({ useRecordSummaryPrefetch: jest.fn() }))
// 포커스 효과는 내비게이션 컨테이너가 있어야 돈다. 어느 열쇠를 거는지만 본다.
jest.mock('../../../hooks/useRefetchStaleOnFocus', () => ({ useRefetchStaleOnFocus: jest.fn() }))
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: jest.fn(() => null) }))
// 토스트의 다시 시도가 부른다. 실물은 넥슨을 친다.
jest.mock('@maple-routine/core/features/schedule-sync/schedule-query', () => ({ refreshSchedules: jest.fn(async () => undefined) }))

// 떠 있는 버튼이 가격 입력 창을 채우고 미입력 건수를 센다. 여기서 재는 것은 화면이지 그 창이
// 아니라 훅째 목으로 세운다(실물은 SQLite 를 친다).
jest.mock('@maple-routine/core/features/boss-profit/use-unpriced-drop-count', () => ({
  useUnpricedDropCount: jest.fn(() => null),
}))

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
// 시트 껍데기는 바텀시트 프로바이더가 있어야 선다. 이 파일은 줄이 시트를 연 채로 남는가만 본다.
jest.mock('../BossDropSheet', () => {
  const { Text } = require('react-native')
  return { BossDropSheet: () => <Text>추가 완료</Text> }
})

const mockedStore = jest.mocked(useBossProfitStore)
const mockedPeriod = jest.mocked(useBossProfitPeriod)
const mockedRound = jest.mocked(useBossProfitRound)
const mockedTrackedOcids = jest.mocked(useTrackedOcids)
const mockedFetchedAt = jest.mocked(useRealtimeFetchedAt)
const mockedNavigation = jest.mocked(useScreenNavigation)

// 새로고침 버튼·다음 기간 버튼은 "현재 기간"에서만 노출/비활성되므로 실행 시점과 무관하게 항상
// 현재를 가리키도록 실제 계산값을 쓴다.
const CURRENT_WEEKLY = getCurrentBossProfitPeriod('weekly', new Date()).periodKey
const CURRENT_MONTHLY = getCurrentBossProfitPeriod('monthly', new Date()).periodKey
const 주간보스 = bossesInSection('weekly')[0].key
const 주간보스이름 = bossesInSection('weekly')[0].name
const 다른주간보스 = bossesInSection('weekly')[1].key
const 고가아이템 = itemsData.items.filter((item) => item.isDrop && item.isValuable)[0].key

/**
 * 화면이 네 훅에서 읽는 값을 한 벌로 적는다. 케이스는 바뀐 것만 덮고 `mockStore` 가 훅마다 나눠 세운다.
 * `snapshot: null` 은 이 기간을 아직 한 번도 못 읽은 상태다.
 */
type 화면값 = Omit<BossProfitStore, 'tab'> &
  PeriodSnapshot &
  Omit<BossProfitPeriod, 'snapshot'> &
  BossProfitRound & {
    tab: BossProfitStore['tab']
    snapshot?: null
    trackedOcids: string[] | null
  }

function mockStore(overrides: Partial<화면값> = {}): void {
  const value: 화면값 = {
    tab: 'weekly',
    periodKey: CURRENT_WEEKLY,
    followsCurrentPeriod: true,
    partyPlans: {},
    setTab: jest.fn(),
    goToCurrentPeriod: jest.fn(),
    followCurrentPeriod: jest.fn(),
    resetToCurrentWeek: jest.fn(),
    goToPreviousPeriod: jest.fn().mockResolvedValue(undefined),
    goToNextPeriod: jest.fn().mockResolvedValue(undefined),
    retryPeriod: jest.fn().mockResolvedValue(undefined),
    loadPartyPlans: jest.fn().mockResolvedValue(undefined),
    setRowParty: jest.fn().mockResolvedValue(undefined),
    saveManualCompletion: jest.fn().mockResolvedValue(undefined),
    cancelManualCompletion: jest.fn().mockResolvedValue(undefined),
    setBossDrops: jest.fn().mockResolvedValue(undefined),
    rows: [],
    dropsByRowKey: {},
    weeklySubtotals: [],
    periodState: 'confirmedEmpty',
    periodPendingAggregation: false,
    canGoPreviousPeriod: true,
    unqueryableCards: [],
    loadedTab: 'weekly',
    loadedPeriodKey: CURRENT_WEEKLY,
    isWindowSyncing: false,
    characterIssues: {},
    staleCharacterNames: [],
    hasNetworkFailure: false,
    status: 'loaded',
    error: null,
    trackedOcids: ['ocid-1'],
    ...overrides,
  }
  const store = {
    tab: value.tab,
    periodKey: value.periodKey,
    followsCurrentPeriod: value.followsCurrentPeriod,
    partyPlans: value.partyPlans,
    setTab: value.setTab,
    goToCurrentPeriod: value.goToCurrentPeriod,
    followCurrentPeriod: value.followCurrentPeriod,
    resetToCurrentWeek: value.resetToCurrentWeek,
    goToPreviousPeriod: value.goToPreviousPeriod,
    goToNextPeriod: value.goToNextPeriod,
    retryPeriod: value.retryPeriod,
    loadPartyPlans: value.loadPartyPlans,
    setRowParty: value.setRowParty,
    saveManualCompletion: value.saveManualCompletion,
    cancelManualCompletion: value.cancelManualCompletion,
    setBossDrops: value.setBossDrops,
  }
  mockedStore.mockImplementation(((selector: (state: typeof store) => unknown) => selector(store)) as never)
  mockedPeriod.mockReturnValue({
    snapshot:
      value.snapshot === null
        ? null
        : {
            rows: value.rows,
            dropsByRowKey: value.dropsByRowKey,
            weeklySubtotals: value.weeklySubtotals,
            periodState: value.periodState,
            periodPendingAggregation: value.periodPendingAggregation,
            canGoPreviousPeriod: value.canGoPreviousPeriod,
            unqueryableCards: value.unqueryableCards,
          },
    loadedTab: value.loadedTab,
    loadedPeriodKey: value.loadedPeriodKey,
    isWindowSyncing: value.isWindowSyncing,
  })
  mockedRound.mockReturnValue({
    characterIssues: value.characterIssues,
    staleCharacterNames: value.staleCharacterNames,
    hasNetworkFailure: value.hasNetworkFailure,
    status: value.status,
    error: value.error,
  })
  mockedTrackedOcids.mockReturnValue(value.trackedOcids)
}

/** `bossKey` 만 덮으면 보이는 이름도 그 보스의 것으로 따라간다. */
function 보스행(overrides: Partial<BossProfitRow> = {}): BossProfitRow {
  const bossKey = overrides.bossKey ?? 주간보스
  return {
    ocid: 'ocid-1',
    characterName: '지내우시',
    imageUrl: null,
    world: null,
    worldKey: null,
    bossKey,
    bossName: bossNameOf(bossKey, bossKey),
    difficulty: 'hard',
    cycle: 'weekly',
    periodKey: CURRENT_WEEKLY,
    periodLabel: '이번 주',
    priceMeso: 10_000_000,
    maxPartySize: 6,
    partySize: 2,
    payoutMeso: 5_000_000,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    isComplete: true,
    defeatedOn: null,
    source: 'auto',
    ...overrides }
}

function 주차소계(overrides: Partial<BossProfitWeeklySubtotal> = {}): BossProfitWeeklySubtotal {
  return {
    ocid: 'ocid-1',
    characterName: '지내우시',
    imageUrl: null,
    periodKey: CURRENT_WEEKLY,
    totalMeso: 5_000_000,
    drops: [],
    state: 'recorded',
    ...overrides }
}

function 드롭(overrides: Partial<RecordedDrop> = {}): RecordedDrop {
  return { itemKey: 'other_ring', itemName: '기타', ...overrides } as RecordedDrop
}

/**
 * 화면이 서는 트리. `rerender` 도 이것을 그대로 다시 넘긴다. 한 벌만 두는 것은 프로바이더가
 * 한쪽에서만 빠지면 그 케이스만 다른 화면을 보기 때문이다.
 */
function 화면트리(focused = true): React.JSX.Element {
  return (
    <SafeAreaProvider initialMetrics={테스트_안전영역}>
      <ThemeProvider>
        {/* 떠 있는 버튼은 하단바 위 슬롯으로 나간다. 호스트가 없으면 트리에서 통째로
            사라져 보인다(`BottomBarOverlay` 의 계약). */}
        <PortalProvider shouldAddRootHost={false}>
          <QuerySubscribedContext.Provider value={focused}>
            <TestPage>
              <BossProfitScreen />
            </TestPage>
          </QuerySubscribedContext.Provider>
          <BottomBarOverlayHost />
        </PortalProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  )
}

function renderScreen(): ReturnType<typeof render> {
  return render(화면트리())
}

beforeEach(() => {
  jest.clearAllMocks()
  mockLedgerReload.mockResolvedValue(undefined)
  resetNexonMaintenanceForTest()
  jest.mocked(useCharacterProfiles).mockReturnValue({})
  // 카운트업의 '직전 표시값' 기억은 모듈 수준이라 언마운트를 건너 산다.
  // 테스트 하나가 곧 세션 하나다.
  clearCountUpMemory()
  mockedFetchedAt.mockReturnValue(null)
  dispatch.mockClear()
  // 층 스택이 없는 가짜다. `useOpenTab` 이 그 깊이를 물어 `popToTop` 을 헛치지 않는다.
  mockedNavigation.mockReturnValue({ navigate, dispatch, getParent: () => undefined } as unknown as ReturnType<
    typeof useScreenNavigation
  >)
  mockStore()
})

describe('빈 상태', () => {
  // 이 화면은 안 보여도 마운트돼 있어 돌아올 때는 포커스만 온다. 돌아올 때 회차가 만료됐으면 받아야 하고, 기간 쿼리는
  // 회차에 기대어 따라 바뀐다. 포커스 훅을 안 걸면 신선한 시간이 지나 돌아와도 옛 완료 상태가 그대로다.
  it('포커스에 회차의 만료된 쿼리를 다시 받는다', async () => {
    await renderScreen()

    expect(jest.mocked(useRefetchStaleOnFocus)).toHaveBeenCalledWith(queryKeys.scheduleRound())
  })

  // 가계부로 옮길 때는 마운트된 채로 떠나고, 수익·지출을 나갈 때는 언마운트된다. 탭과 기간은 스토어에 있어 둘 다 여기서 돌린다.
  it('페이지를 떠나면 보는 기간을 주간 · 이번 주로 돌린다', async () => {
    const resetToCurrentWeek = jest.fn()
    mockStore({ resetToCurrentWeek })
    const view = await renderScreen()
    expect(resetToCurrentWeek).not.toHaveBeenCalled()

    await leavePage()
    expect(resetToCurrentWeek).toHaveBeenCalledTimes(1)

    await act(async () => {
      view.unmount()
    })
    expect(resetToCurrentWeek).toHaveBeenCalledTimes(2)
  })

  // 보스 관리는 이 화면 위에 열려서 이 화면이 마운트된 채다. 거기서 바꾼 파티 인원을 돌아올 때 읽지 않으면 옛 인원이 남는다.
  it('다시 보일 때마다 파티 인원을 읽는다', async () => {
    const loadPartyPlans = jest.fn().mockResolvedValue(undefined)
    mockStore({ loadPartyPlans })
    const view = await renderScreen()
    expect(loadPartyPlans).toHaveBeenCalledTimes(1)

    await act(async () => view.rerender(화면트리(false)))
    expect(loadPartyPlans).toHaveBeenCalledTimes(1)

    await act(async () => view.rerender(화면트리(true)))
    expect(loadPartyPlans).toHaveBeenCalledTimes(2)
  })

  // 떠날 때 보는 기간이 이번 주로 돌아가므로, 지난 주 금액을 기억한 채 다시 들어오면 그 값에서 굴러간다.
  it('지난 주를 보다 떠났다 다시 들어오면 총 수입이 굴러가지 않고 이번 주 금액으로 선다', async () => {
    // 카드와 행의 금액 키에는 기간이 들어 있다. 첫 화면도 이번 주로 그리면 그 금액들이 30,000,000 에서
    // 굴러가고, 그 갱신이 테스트가 끝난 뒤에 남는다.
    const 지난주 = getAdjacentPeriodKey('weekly', CURRENT_WEEKLY, 'prev')
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      periodKey: 지난주,
      loadedPeriodKey: 지난주,
      followsCurrentPeriod: false,
      rows: [보스행({ periodKey: 지난주, payoutMeso: 30_000_000 })],
    })
    const first = await renderScreen()
    await act(async () => {
      first.unmount()
    })

    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행({ payoutMeso: 5_000_000 })] })
    const { getByTestId } = await renderScreen()

    expect(within(getByTestId('boss-profit-summary')).getByText(/^5,000,000/)).toBeTruthy()
  })

  it('`trackedOcids` 가 `null` 이면 빈 상태를 그리지 않는다. "아직 안 읽었다" 는 "0명" 이 아니다', async () => {
    mockStore({ trackedOcids: null })
    const { queryByText, getByText } = await renderScreen()

    expect(queryByText('추적 중인 캐릭터가 없습니다')).toBeNull()
    expect(getByText('보스 수입')).toBeTruthy()
  })

  it('빈 배열이면 빈 상태만 보인다. 진입점은 두지 않는다', async () => {
    mockStore({ trackedOcids: [] })
    const { getByText, queryByLabelText } = await renderScreen()

    expect(getByText('추적 중인 캐릭터가 없습니다')).toBeTruthy()
    // 값을 매길 드롭이 아직 하나도 없다. 문을 열어 두면 빈 화면으로 보낸다.
    expect(queryByLabelText('아이템 가격 입력')).toBeNull()
  })

  // **열어 둔 채로 보낸다** 는 그대로이고 **목적지만 바뀌었다**. 피커를 여는
  // 자리가 설정 하나가 됐다.
  it('빈 상태 CTA 는 피커를 열어 둔 채로 설정 탭에 보낸다', async () => {
    mockStore({ trackedOcids: [] })
    const { getByText } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByText('캐릭터 선택하러 가기'))
    })

    // 층이 스택이 되면서 이동이 두 단 중첩이 됐다. 설정은 **그룹 층**에
    // 살고, 파라미터는 가장 안쪽 화면에 붙는다.
    expect(navigate).toHaveBeenCalledWith('Main', {
      screen: 'Groups',
      params: { screen: 'Settings', params: { openPicker: true } },
    }, { pop: true })
  })
})

// 파티 인원 관리는 보스 수익과 바로 이어지는데 이 화면에서 보스 관리로 가는 길이 없었다.
describe('초기화 시각', () => {
  const NOT_FAKED = [
    'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask',
    'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime',
  ] as never

  afterEach(() => {
    jest.useRealTimers()
  })

  // 스토어의 기간은 앱을 켤 때 정해진다. 수요일에 켠 앱에서 목요일에 처음 열어도 이번 주를 봐야 한다.
  it('처음 마운트하면 지금 기간을 따라가게 부른다', async () => {
    const followCurrentPeriod = jest.fn()
    mockStore({ followCurrentPeriod })

    await renderScreen()

    expect(followCurrentPeriod).toHaveBeenCalledTimes(1)
  })

  it('보던 중에 목요일 0시의 틱이 올라 지금 기간이 바뀌면 다시 부른다', async () => {
    jest.useFakeTimers({ doNotFake: NOT_FAKED })
    jest.setSystemTime(new Date('2026-11-11T23:55:00+09:00'))
    const followCurrentPeriod = jest.fn()
    mockStore({ followCurrentPeriod, periodKey: '2026-11-05', loadedPeriodKey: '2026-11-05' })
    await renderScreen()
    expect(followCurrentPeriod).toHaveBeenCalledTimes(1)

    jest.setSystemTime(new Date('2026-11-12T00:30:00+09:00'))
    await act(async () => {
      useResetBoundaryTick.setState((state) => ({ tick: state.tick + 1 }))
    })

    expect(followCurrentPeriod).toHaveBeenCalledTimes(2)
    expect(followCurrentPeriod.mock.calls[1][0]).toEqual(new Date('2026-11-12T00:30:00+09:00'))
  })
})

describe('보스 관리로 가는 길', () => {
  it('헤더의 `보스 관리` 를 누르면 보스 관리 화면을 연다', async () => {
    const { getByText } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByText('보스 관리'))
    })

    expect(navigate).toHaveBeenCalledWith('BossManage')
  })

  it('누르면 촉각이 한 번 난다', async () => {
    const tap = jest.fn(async () => undefined)
    setHapticsPort({ tap, select: async () => {} })
    const { getByText } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByText('보스 관리'))
    })

    expect(tap).toHaveBeenCalledTimes(1)
    installNoopNativePorts()
  })

  it('과거 기간에서도 선다', async () => {
    mockStore({ periodKey: '2026-07-02' })
    const { getByText } = await renderScreen()

    expect(getByText('보스 관리')).toBeTruthy()
  })
})

describe('아이템 가격 입력으로 가는 문', () => {
  function 월간으로(): void {
    mockStore({
      tab: 'monthly',
      loadedTab: 'monthly',
      periodKey: CURRENT_MONTHLY,
      loadedPeriodKey: CURRENT_MONTHLY,
    })
  }

  // 배지 수는 버튼이 여는 가격 입력 화면과 같은 주의 것이어야 한다.
  it('버튼은 보고 있는 주의 미입력 건수를 센다', async () => {
    await renderScreen()

    expect(jest.mocked(useUnpricedDropCount)).toHaveBeenCalledWith(CURRENT_WEEKLY)
  })

  it('떠 있는 버튼을 누르면 보고 있는 주를 들고 하위 페이지로 push 한다', async () => {
    const { getByLabelText } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByLabelText('아이템 가격 입력'))
    })
    expect(navigate).toHaveBeenCalledWith('DropPrice', { cycle: 'weekly', periodKey: CURRENT_WEEKLY })
  })

  it('월간 탭에서는 버튼이 서지 않는다', async () => {
    월간으로()
    const { queryByLabelText } = await renderScreen()

    expect(queryByLabelText('아이템 가격 입력')).toBeNull()
  })

  // 버튼은 콘텐츠를 밀어내지 않는다. 갚지 않으면 마지막 카드가 원 뒤로 들어간다.
  it('버튼이 선 탭에서만 그 몫을 바닥에 갚는다', async () => {
    const 주간 = await renderScreen()
    expect(flattenStyle(주간.getByTestId('pull-content').props.style).paddingBottom).toBe(
      FAB_SPACE_PX,
    )

    월간으로()
    const 월간 = await renderScreen()
    expect(flattenStyle(월간.getByTestId('pull-content').props.style).paddingBottom).toBe(
      FAB_CONTENT_GAP_PX,
    )
  })
})

describe('탭과 기간 네비게이터', () => {
  it('탭을 누르면 `setTab` 이 불린다', async () => {
    const setTab = jest.fn()
    mockStore({ setTab })
    const { getByText } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByText('월간'))
    })

    expect(setTab).toHaveBeenCalledWith('monthly')
  })

  // 화살표는 한 칸(정확히는 기록이 있는 다음 칸)씩만 옮기므로 과거를 훑다가 이번 주로
  // 돌아오는 길이 따로 있어야 한다. 겹화살표는 다음 화살표 옆에 서고, 지금 기간이면 숨지 않고 흐리다.
  it('지금 기간을 보고 있으면 겹화살표가 잠긴다', async () => {
    mockStore({ periodKey: CURRENT_WEEKLY })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText('이번 주로 이동')).toBeDisabled()
  })

  it('과거 기간에서는 겹화살표가 열리고 누르면 지금 기간으로 부른다', async () => {
    const goToCurrentPeriod = jest.fn()
    mockStore({ periodKey: '2026-07-02', goToCurrentPeriod })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText('이번 주로 이동')).not.toBeDisabled()
    await act(async () => {
      fireEvent.press(getByLabelText('이번 주로 이동'))
    })

    expect(goToCurrentPeriod).toHaveBeenCalled()
  })

  it('월간 탭에서는 겹화살표의 이름이 이번 달로 이동이다', async () => {
    mockStore({ tab: 'monthly', periodKey: CURRENT_MONTHLY, loadedTab: 'monthly', loadedPeriodKey: CURRENT_MONTHLY })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText('이번 달로 이동')).toBeDisabled()
  })

  it('‹ › 는 각각 이전·다음 기간을 부른다', async () => {
    const goToPreviousPeriod = jest.fn()
    const goToNextPeriod = jest.fn()
    mockStore({ goToPreviousPeriod, goToNextPeriod, periodKey: '2026-07-09' })
    const { getByLabelText } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByLabelText('이전 기간'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('다음 기간'))
    })

    expect(goToPreviousPeriod).toHaveBeenCalled()
    expect(goToNextPeriod).toHaveBeenCalled()
  })

  it('최신 기간에서는 다음 기간 버튼이 잠긴다', async () => {
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText('다음 기간')).toBeDisabled()
  })

  it('과거 기간에서는 다음 기간 버튼이 열린다', async () => {
    mockStore({ periodKey: '2026-07-09' })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText('다음 기간')).not.toBeDisabled()
  })

  it('이전 이동 가능 여부는 **스토어가 판단한다**(#29). 화면이 다시 계산하지 않는다', async () => {
    mockStore({ canGoPreviousPeriod: false })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText('이전 기간')).toBeDisabled()
  })

  // 화면은 그대로여도 **보는 기간이 바뀐다**. 손끝이 답하는 것은 화면 전환이 아니라 누름이 먹혔다이다.
  describe('기간 이동의 촉각', () => {
    const tap = jest.fn(async () => undefined)

    beforeEach(() => {
      tap.mockClear()
      setHapticsPort({ tap, select: async () => {} })
    })

    afterEach(installNoopNativePorts)

    it('‹ › 에 한 번씩 난다', async () => {
      mockStore({ periodKey: '2026-07-09' })
      const { getByLabelText } = await renderScreen()

      await act(async () => {
        fireEvent.press(getByLabelText('이전 기간'))
      })
      expect(tap).toHaveBeenCalledTimes(1)

      await act(async () => {
        fireEvent.press(getByLabelText('다음 기간'))
      })
      expect(tap).toHaveBeenCalledTimes(2)
    })

    it('겹화살표에도 난다', async () => {
      mockStore({ periodKey: '2026-07-02' })
      const { getByLabelText } = await renderScreen()

      await act(async () => {
        fireEvent.press(getByLabelText('이번 주로 이동'))
      })

      expect(tap).toHaveBeenCalledTimes(1)
    })

    // 최신 기간에서는 `다음 기간` 이 꺼져 있다. 꺼진 버튼은 누름 자체가 안 들어간다.
    it('끝 기간의 꺼진 화살표에는 안 난다', async () => {
      const { getByLabelText } = await renderScreen()

      await act(async () => {
        fireEvent.press(getByLabelText('다음 기간'))
      })

      expect(tap).not.toHaveBeenCalled()
    })
  })
})

describe('갱신 시각', () => {

  // 제목에 딸린 작은 글씨다. 기간 탭 줄에 있던 것을 제목 아래로 옮겼다.
  it('기간 탭 줄이 아니라 제목 줄 아래에 선다', async () => {
    mockedFetchedAt.mockReturnValue('2026-09-08T05:03:22.000Z')
    const { getByTestId } = await renderScreen()

    const line = getByTestId('data-freshness')
    expect(within(getByTestId('page-header-title-row')).queryByTestId('data-freshness')).toBeNull()
    expect(within(getByTestId('page-header')).getByTestId('data-freshness')).toBe(line)
  })

  // **자리는 지킨다.** 값이 들어오는 순간 줄이 생기면 헤더가 16 만큼 내려앉고 그 아래 화면
  // 전체가 한 번 밀린다. 콜드 스타트 첫 진입에서 실제로 일어난다.
  it('받은 적이 없으면 글자만 빈다', async () => {
    mockedFetchedAt.mockReturnValue(null)
    const { getByTestId } = await renderScreen()

    expect(getByTestId('data-freshness')).toHaveTextContent('')
  })
})

describe('당겨서 새로고침', () => {
  // 당김은 **부모에게 부탁만** 한다. 조각 둘(`live` 는 회차와 오늘 강화, `window` 는 13일 창)만 고른다. 강화 사용
  // 내역 한 달치는 이 화면이 안 그리므로 안 받는다. 회차가 기록을 쓰면 기간 쿼리는 무효화로 따라온다.
  it('당김이 층의 다시 불러오기를 live · window 조각으로 부른다', async () => {
    mockStore({ trackedOcids: ['ocid-1'] })
    const { getByTestId } = await renderScreen()

    const control = getByTestId('screen-scroll').props.refreshControl
    await act(async () => {
      control.props.onRefresh()
    })

    expect(mockLedgerReload).toHaveBeenCalledTimes(1)
    expect(mockLedgerReload).toHaveBeenCalledWith(['live', 'window'])
  })

  // 어느 기간에서도 당길 수 있다(사용자 지정). 당김은 창이 못 받은 날짜를 다시 부르는 일이라
  // 지난 기간에서도 실제로 값이 채워진다.
  it('지난 기간에서도 컨트롤을 단다', async () => {
    mockStore({ periodKey: '2026-07-09' })
    const { getByTestId } = await renderScreen()

    expect(getByTestId('screen-scroll').props.refreshControl).toBeDefined()
  })



  // 회귀 가드. 조회 중 과 당겼다 는 다른 사실이다.
  //
  // `refreshing = status === 'loading'` 으로 두면 화면 마운트 하이드레이션만으로 인디케이터가
  // 프로그램적으로 열린다. 조회 중… 은 그대로 뜬다. 그쪽이 조회를 말하는 자리다.
  it('재조회 중이어도 컨트롤은 안 돈다. 당김이 연 회차가 아니다', async () => {
    mockStore({ status: 'loading' })
    const { getByTestId } = await renderScreen()

    expect(getByTestId('screen-scroll').props.refreshControl.props.refreshing).toBe(false)
  })
})

describe('기간 상태별 표현', () => {
  it('`confirmedEmpty` 는 확정된 빈 상태다. 조회 불가와 디자인을 공유하지 않는다', async () => {
    mockStore({ status: 'loaded', periodState: 'confirmedEmpty' })
    const { getByText } = await renderScreen()

    expect(getByText('아직 처치한 보스가 없습니다')).toBeTruthy()
  })

  // 이름을 모르는 캐릭터는 카드를 만들지 않는다. 기록이 있어도 카드가 없으므로 처치한 보스가 없다고 하면 거짓이다.
  it('점검 중이고 추적 캐릭터의 이름을 하나도 모르면 점검이 끝나면 갱신된다고 말한다', async () => {
    useNexonMaintenanceStore.setState({ active: true })
    const { getByText, queryByText } = await renderScreen()

    expect(getByText('API 점검이 끝나면 캐릭터 정보가 갱신됩니다')).toBeTruthy()
    expect(queryByText('아직 처치한 보스가 없습니다')).toBeNull()
    expect(queryByText('보스를 처치하면 수입이 자동으로 집계됩니다')).toBeNull()
  })

  it('점검 중이어도 이름을 하나라도 알면 확정된 빈 상태다', async () => {
    useNexonMaintenanceStore.setState({ active: true })
    jest.mocked(useCharacterProfiles).mockReturnValue({ 'ocid-1': { name: '지내우시', level: 291, imageUrl: null, accessFlag: true } })
    const { getByText } = await renderScreen()

    expect(getByText('아직 처치한 보스가 없습니다')).toBeTruthy()
  })

  // `notCollected` 로 접히려면 어느 캐릭터의 결과가 그것이어야 하고, 그러면
  // `periodPendingAggregation` 이 참이라 이 블록 자체가 안 그려진다. 고지가 설 자리가 없다.
  // 그 자리를 대신할 안내는 따로 디자인한다(사용자 지정).
  it('`notCollected` 에 고지를 안 세운다', async () => {
    mockStore({ status: 'loaded', periodState: 'notCollected' })
    const { queryByText } = await renderScreen()

    expect(queryByText('아직 집계되지 않았습니다')).toBeNull()
    expect(queryByText('다시 시도')).toBeNull()
  })

  // 기간 이동이 기록이 있는 기간으로만 착지하고 비-현재 기간의 행은 기록에서만 나오므로,
  // 이 자리에 `outOfRange` 로 서는 길이 사라졌다. 남는 경우는 달 경계 미리보기(아직 오지 않은
  // 주)뿐이고 거기서 `조회 가능한 기간을 지났다` 는 거짓이다.
  it('`outOfRange` 에 조회 불가 고지를 안 세운다. 아직 안 잡은 것이다', async () => {
    mockStore({ status: 'loaded', periodState: 'outOfRange' })
    const { getByText, queryByText } = await renderScreen()

    expect(queryByText('이 기간은 조회할 수 없습니다')).toBeNull()
    expect(getByText('아직 처치한 보스가 없습니다')).toBeTruthy()
  })

  it('카드가 없는 `failed` 는 실패 상태 + 재시도다', async () => {
    const retryPeriod = jest.fn()
    mockStore({ status: 'loaded', periodState: 'failed', retryPeriod })
    const { getByText } = await renderScreen()

    expect(getByText('이 기간을 불러오지 못했습니다')).toBeTruthy()
    await act(async () => {
      fireEvent.press(getByText('다시 시도'))
    })
    expect(retryPeriod).toHaveBeenCalled()
  })

  it('카드가 있는 `failed` 는 인라인이 아니라 토스트다. 문구가 사라진 자리에 빈 칸이 남지 않는다', async () => {
    mockStore({ status: 'loaded', periodState: 'failed', rows: [보스행()] })
    const { queryByText } = await renderScreen()

    expect(queryByText('네트워크 상태를 확인해주세요')).toBeNull()
    expect(mockShowError).toHaveBeenCalledWith('이 기간을 불러오지 못했습니다', expect.anything())
  })

  it('기록이 있으면 아무 고지도 띄우지 않는다', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { queryByText } = await renderScreen()

    expect(queryByText('아직 집계되지 않았습니다')).toBeNull()
    expect(queryByText('아직 처치한 보스가 없습니다')).toBeNull()
  })
})

// 목요일 새벽에는 지난주 수요일만 집계 전이라, 그 주가 화요일 스냅샷으로 굳는다. 수요일에만
// 잡았으면 0 메소가 되는데 그것은 확정이 아니다. 빈 상태로 갈아치우면 `없다` 로 읽힌다
// (사용자 지정). 안내 문구는 따로 디자인한다.
describe('아직 집계 안 된 날이 있을 때', () => {
  it('기록이 없어도 요약을 그린다. 빈 상태로 안 갈아친다', async () => {
    mockStore({ status: 'loaded', periodPendingAggregation: true })
    const { getByText, queryByText } = await renderScreen()

    expect(getByText(/총 수입$/)).toBeTruthy()
    expect(queryByText('아직 처치한 보스가 없습니다')).toBeNull()
  })

  // 집계를 기다리는 것이 아니면 예전대로다.
  it('아니면 빈 상태를 그린다', async () => {
    mockStore({ status: 'loaded', periodPendingAggregation: false })
    const { getByText } = await renderScreen()

    expect(getByText('아직 처치한 보스가 없습니다')).toBeTruthy()
  })
})

describe('로딩', () => {
  // 불러오는 중은 **층이 말한다**(`LedgerLoadingModal`). 화면이 자기 카드를 또 세우면 같은
  // 사실이 두 번 서고, 그 카드는 층 모달 밑에 깔려 문턱 전 400ms 만 보인다.
  it('페이지 로딩 카드를 안 그린다. 그 말은 층이 한다', async () => {
    mockStore({ status: 'loading' })
    const { queryByText } = await renderScreen()

    expect(queryByText('불러오고 있어요')).toBeNull()
  })

  it('캐시된 행이 있으면 재조회 중에도 목록을 계속 보여준다', async () => {
    mockStore({ status: 'loading', rows: [보스행()] })
    const { getByText } = await renderScreen()

    expect(getByText('지내우시')).toBeTruthy()
  })

  // 창 동기화를 기다리는 기간은 쿼리가 `isWindowSyncing` 으로 말한다. 앞 기간의 값이 `placeholderData` 로 남아 있어도
  // 그것은 다른 기간의 카드라 그리지 않는다.
  it('창 동기화를 기다리는 동안은 그 기간 문구를 쓰고 카드는 그리지 않는다', async () => {
    mockStore({ isWindowSyncing: true, rows: [보스행()] })
    const { getByText, queryByText } = await renderScreen()

    expect(getByText(/기록을 불러오고 있어요$/)).toBeTruthy()
    expect(queryByText('지내우시')).toBeNull()
  })

  it('이 기간을 아직 한 번도 못 읽었으면 빈 상태가 아니라 불러오는 중이다', async () => {
    mockStore({ snapshot: null })
    const { getByText, queryByText } = await renderScreen()

    expect(getByText(/기록을 불러오고 있어요$/)).toBeTruthy()
    expect(queryByText('아직 처치한 보스가 없습니다')).toBeNull()
  })
})

// 카드가 서는 차례는 행의 순서(= 스토어의 레벨 내림차순)가
// 아니라 사용자가 캐릭터 관리에서 정한 저장 배열 순서다.
describe('캐릭터 카드 순서', () => {
  /** 카드 헤더에 그려진 캐릭터 이름을 카드 순서대로. */
  async function 카드이름들(store: Partial<화면값>): Promise<string[]> {
    mockStore({ status: 'loaded', periodState: 'recorded', ...store })
    const { getAllByTestId } = await renderScreen()

    return getAllByTestId('character-accordion').map((card) =>
      within(card).getAllByText(/^(지내우시|두번째)$/)[0].props.children as string,
    )
  }

  it('저장 배열 순서가 카드 순서다. 행 순서가 아니다', async () => {
    expect(
      await 카드이름들({
        trackedOcids: ['ocid-2', 'ocid-1'],
        rows: [보스행(), 보스행({ ocid: 'ocid-2', characterName: '두번째' })] }),
    ).toEqual(['두번째', '지내우시'])
  })

  // 순서를 정하는 함수가 목록의 크기를 바꾸면 안 된다. 저장 목록과 행이 한순간 어긋날 때
  // 캐릭터 카드가 통째로 사라지는 것이 가장 나쁜 실패다.
  it('저장 목록에 없는 캐릭터의 카드도 사라지지 않는다', async () => {
    expect(
      await 카드이름들({
        trackedOcids: ['ocid-2'],
        rows: [보스행(), 보스행({ ocid: 'ocid-2', characterName: '두번째' })] }),
    ).toEqual(['두번째', '지내우시'])
  })
})

describe('총 수입 헤드라인', () => {
  it('여러 캐릭터의 합계가 하나의 숫자로 선다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행(), 보스행({ ocid: 'ocid-2', characterName: '두번째', payoutMeso: 3_000_000 })] })
    const { getByText } = await renderScreen()

    // 헤드라인과 카드가 같은 어휘(`N 메소`)를 쓰므로 합계 숫자로 가른다. 카드는 5·3백만이다.
    expect(getByText(/^8,000,000 /)).toBeTruthy()
  })

  it('단위 앞에 **실제 공백 문자**를 남긴다. 스크린리더가 붙여 읽지 않게', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { getByText } = await renderScreen()

    expect(getByText('메소').parent?.props.children).toEqual(
      expect.arrayContaining([' ']),
    )
  })

  it('아이템 판매가가 결정석 위에 얹힌다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행()],
      dropsByRowKey: {
        [`ocid-1|${주간보스}|hard|${CURRENT_WEEKLY}`]: [
          드롭({ priceState: 'entered', priceMeso: 2_000_000, priceShare: 1 }),
        ] } })
    const { getAllByText } = await renderScreen()

    // 헤드라인과 그 캐릭터 카드가 같은 값을 말한다. 둘 다 움직여야 합산이 한 곳에서만 일어난다.
    expect(getAllByText(/^7,000,000 /)).toHaveLength(2)
  })

  it('미입력 드롭은 총액을 한 푼도 움직이지 않는다. 0원이 아니라 "아직 안 적었다" 다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행()],
      dropsByRowKey: {
        [`ocid-1|${주간보스}|hard|${CURRENT_WEEKLY}`]: [드롭({ priceMeso: 9_000_000 })] } })
    const { getAllByText } = await renderScreen()

    expect(getAllByText(/^5,000,000 /)).toHaveLength(2)
  })

  // 사용자 보고. 미완료 행은 금액 자리에 `미완료` 배지를 세워 돈을 아예 안 그리는데 합계만
  // 그것을 더하고 있었다. 카드 어디에도 없는 돈이 총액에 섰다.
  it('미완료 보스에 매긴 가격은 총액에 안 든다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행(), 보스행({ bossKey: 다른주간보스, isComplete: false, payoutMeso: null })],
      dropsByRowKey: {
        [`ocid-1|${다른주간보스}|hard|${CURRENT_WEEKLY}`]: [
          드롭({ priceState: 'entered', priceMeso: 2_000_000, priceShare: 1 }),
        ] } })
    const { getAllByText, queryByText } = await renderScreen()

    // 완료된 행의 결정석만 선다. 헤드라인과 캐릭터 카드가 같은 값을 말한다.
    expect(getAllByText(/^5,000,000 /)).toHaveLength(2)
    expect(queryByText(/^7,000,000 /)).toBeNull()
  })

  it('그 보스가 완료로 바뀌면 같은 기록이 그대로 총액에 들어온다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행({ bossKey: 다른주간보스 })],
      dropsByRowKey: {
        [`ocid-1|${다른주간보스}|hard|${CURRENT_WEEKLY}`]: [
          드롭({ priceState: 'entered', priceMeso: 2_000_000, priceShare: 1 }),
        ] } })
    const { getAllByText } = await renderScreen()

    expect(getAllByText(/^7,000,000 /)).toHaveLength(2)
  })

  // 총 수익은 화면 바탕 위 헤드라인이 아니라 카드 하나다. 금액 · 결정석 · 자세히가 한 카드에 모인다.
  it('총 수입을 카드 하나에 담는다', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { getByTestId } = await renderScreen()

    const summary = within(getByTestId('boss-profit-summary'))
    expect(summary.getByText('메소')).toBeTruthy()
    expect(summary.getByLabelText('총 수입 자세히 보기')).toBeTruthy()
    expect(summary.getByText(/총 수입$/)).toBeTruthy()
  })

  it('자세히 보기를 누르면 결정석·아이템·합계가 갈려 나온다', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { getByLabelText, getByTestId, getByText } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByLabelText('총 수입 자세히 보기'))
    })

    expect(getByTestId('item-revenue-popover')).toBeTruthy()
    expect(getByText('결정석')).toBeTruthy()
    expect(getByText('아이템')).toBeTruthy()
    expect(getByText('합계')).toBeTruthy()
  })

  // 주간 탭의 행에는 그 주에 선 월간 보스가 섞인다. 총 수익은 합친 값이 맞지만 상자는 무엇이
  // 얼마인지 말하는 자리다. 순수 함수 둘이 각각 맞아도 배선이 끊기면 여기서만 잡힌다.
  it('주간 탭에 월간 보스가 서면 결정석이 주간·월간 두 줄로 갈린다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [
        보스행({ payoutMeso: 6_000_000 }),
        보스행({ bossKey: bossesInSection('monthly')[0].key, cycle: 'monthly', payoutMeso: 4_000_000 }),
      ] })
    const { getByLabelText, getByTestId } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByLabelText('총 수입 자세히 보기'))
    })

    const popover = within(getByTestId('item-revenue-popover'))
    expect(popover.getByText('주간 결정석')).toBeTruthy()
    expect(popover.getByText('6,000,000')).toBeTruthy()
    expect(popover.getByText('월간 결정석')).toBeTruthy()
    expect(popover.getByText('4,000,000')).toBeTruthy()
    expect(popover.queryByText('결정석')).toBeNull()
    // 합계는 갈라도 그대로다.
    expect(popover.getByText('10,000,000')).toBeTruthy()
  })

  it('월간 보스가 없는 주는 결정석 한 줄 그대로다', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { getByLabelText, getByTestId } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByLabelText('총 수입 자세히 보기'))
    })

    const popover = within(getByTestId('item-revenue-popover'))
    expect(popover.getByText('결정석')).toBeTruthy()
    expect(popover.queryByText('주간 결정석')).toBeNull()
  })

  it('총 수입 상자는 모든 카드의 드롭에서 비싼 순 상위 10건과 나머지 한 줄이다', async () => {
    const 값매김 = (itemName: string, 억: number): RecordedDrop =>
      드롭({ itemKey: null, itemName, priceState: 'entered', priceMeso: 억 * 100_000_000, priceShare: 1 })
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행(), 보스행({ ocid: 'ocid-2', characterName: '두번째' })],
      dropsByRowKey: {
        [`ocid-1|${주간보스}|hard|${CURRENT_WEEKLY}`]: [1, 2, 3, 4, 5, 6].map((n) =>
          값매김(`첫째${n}`, n === 1 ? 1 : n * 10),
        ),
        [`ocid-2|${주간보스}|hard|${CURRENT_WEEKLY}`]: [
          ...[1, 2, 3, 4, 5, 6].map((n) => 값매김(`둘째${n}`, n === 1 ? 2 : n * 10 + 1)),
          드롭({ itemKey: null, itemName: '미입력' }),
        ],
      } })
    const { getByLabelText, getByTestId } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByLabelText('총 수입 자세히 보기'))
    })

    const popover = within(getByTestId('item-revenue-popover'))
    expect(popover.getByText('둘째6')).toBeTruthy()
    expect(popover.getByText('첫째2')).toBeTruthy()
    expect(popover.queryByText('첫째1')).toBeNull()
    expect(popover.queryByText('둘째1')).toBeNull()
    expect(popover.queryByText('미입력')).toBeNull()
    // 순위 밖 둘(1억 · 2억)의 몫 합.
    expect(popover.getByText('외 2건')).toBeTruthy()
    expect(popover.getByText('3.0억')).toBeTruthy()
  })

  // 상자는 주차 소계의 드롭에 월간 보스 행의 드롭을 더한다. 소계는 그 보스의 것을 안 담는다.
  it('월간 탭의 총 수입 상자는 주차 소계와 월간 보스 행의 드롭을 함께 읽는다', async () => {
    const 월간드롭 = 드롭({ itemKey: null, itemName: '월간 아이템', priceState: 'entered', priceMeso: 4_000_000, priceShare: 1 })
    const 주간드롭 = 드롭({ itemKey: null, itemName: '주간 아이템', priceState: 'entered', priceMeso: 1_000_000, priceShare: 1 })
    mockStore({
      status: 'loaded',
      tab: 'monthly',
      periodKey: CURRENT_MONTHLY,
      loadedTab: 'monthly',
      loadedPeriodKey: CURRENT_MONTHLY,
      periodState: 'recorded',
      rows: [보스행({ bossKey: bossesInSection('monthly')[0].key, cycle: 'monthly', periodKey: CURRENT_MONTHLY, payoutMeso: 0 })],
      dropsByRowKey: { [`ocid-1|${bossesInSection('monthly')[0].key}|hard|${CURRENT_MONTHLY}`]: [월간드롭] },
      weeklySubtotals: [주차소계({ periodKey: '2026-01-01', totalMeso: 11_000_000, drops: [주간드롭] })] })
    const { getByLabelText, getByTestId } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByLabelText('총 수입 자세히 보기'))
    })

    const popover = within(getByTestId('item-revenue-popover'))
    expect(popover.getByText('주간 아이템')).toBeTruthy()
    expect(popover.getByText('월간 아이템')).toBeTruthy()
    // 합계 15,000,000 = 결정석 10,000,000 + 아이템 5,000,000
    expect(popover.getByText('5,000,000')).toBeTruthy()
    expect(popover.getByText('10,000,000')).toBeTruthy()
    expect(popover.getByText('15,000,000')).toBeTruthy()
  })

  it('월드를 아는 캐릭터가 있으면 결정석 판매 현황 칩이 선다. 월간 몫을 함께 든다', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행({ world: '스카니아', worldKey: 'scania' })] })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText(`주간 결정석 판매 1개, 월간 결정석 0개`)).toBeTruthy()
  })

  // 주간 탭 행에 그 주에 선 월간 보스가 들어 있어, 그 주의 칩이 월간 결정석을 센다.
  it('그 주에 월간 보스를 잡았으면 월간 몫이 그 수이고 주간 몫은 그대로다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [
        보스행({ world: '스카니아', worldKey: 'scania' }),
        보스행({ bossKey: bossesInSection('monthly')[0].key, cycle: 'monthly', periodKey: CURRENT_MONTHLY, world: '스카니아', worldKey: 'scania' }),
      ] })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText(`주간 결정석 판매 1개, 월간 결정석 1개`)).toBeTruthy()
  })

  it('기간 전체 고가 드롭이 있으면 헤드라인에도 뱃지가 붙는다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행()],
      dropsByRowKey: {
        [`ocid-1|${주간보스}|hard|${CURRENT_WEEKLY}`]: [드롭({ itemKey: 고가아이템, itemName: 고가아이템 })] } })
    const { getByLabelText } = await renderScreen()

    expect(getByLabelText('이 기간 고가 드롭')).toBeTruthy()
  })

  it('미완료 보스의 고가 드롭은 헤드라인 뱃지를 못 만든다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      rows: [보스행({ isComplete: false, payoutMeso: null })],
      dropsByRowKey: {
        [`ocid-1|${주간보스}|hard|${CURRENT_WEEKLY}`]: [드롭({ itemKey: 고가아이템, itemName: 고가아이템 })] } })
    const { queryByTestId } = await renderScreen()

    expect(queryByTestId('valuable-drop-badge')).toBeNull()
  })

  it('고가 드롭이 없으면 헤드라인 뱃지를 렌더하지 않는다', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { queryByLabelText } = await renderScreen()

    expect(queryByLabelText('이 기간 고가 드롭')).toBeNull()
  })
})

describe('월간 탭', () => {
  it('주차별 합계만 있는 캐릭터도 그룹이 생긴다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      tab: 'monthly',
      loadedTab: 'monthly',
      periodKey: CURRENT_MONTHLY,
      loadedPeriodKey: CURRENT_MONTHLY,
      rows: [],
      weeklySubtotals: [주차소계()] })
    const { getByText } = await renderScreen()

    expect(getByText('지내우시')).toBeTruthy()
  })

  // 월간 탭에는 **월간 결정석만** 선다(사용자 지정). 주간 90 은 주마다의 한도라 한 달의 합에는 뜻이 없다.
  it('월간 결정석 칩만 선다', async () => {
    mockStore({
      status: 'loaded',
      periodState: 'recorded',
      tab: 'monthly',
      loadedTab: 'monthly',
      periodKey: CURRENT_MONTHLY,
      loadedPeriodKey: CURRENT_MONTHLY,
      rows: [보스행({ bossKey: bossesInSection('monthly')[0].key, cycle: 'monthly', periodKey: CURRENT_MONTHLY, world: '스카니아', worldKey: 'scania' })],
      weeklySubtotals: [주차소계()] })
    const { getByText, getByLabelText, queryByLabelText } = await renderScreen()

    expect(getByText(/총 수입$/)).toBeTruthy()
    expect(getByLabelText('월간 결정석 1개')).toBeTruthy()
    expect(queryByLabelText(/주간 결정석 판매/)).toBeNull()
  })
})

describe('구조 계약', () => {
  it('페이지 헤더에는 경계 페이드를 두지 않는다(회귀 가드)', async () => {
    const { queryByTestId, getByTestId } = await renderScreen()

    expect(getByTestId('page-header')).toBeTruthy()
    expect(queryByTestId('page-header-fade')).toBeNull()
  })

  it('기간이 바뀌면 스크롤을 최상단으로 옮긴다. 목적지가 0 인 것이 계약이다', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo')
    const { rerender } = await renderScreen()
    scrollTo.mockClear()

    mockStore({ periodKey: '2026-07-09' })
    await act(async () => {
      rerender(화면트리())
    })

    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false })
    scrollTo.mockRestore()
  })

  it('탭·기간이 그대로면 스크롤을 건드리지 않는다. 히스토리 왕복의 위치 유지가 깨진다', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo')
    const { rerender } = await renderScreen()
    scrollTo.mockClear()

    await act(async () => {
      rerender(화면트리())
    })

    expect(scrollTo).not.toHaveBeenCalled()
    scrollTo.mockRestore()
  })

  it('탭·기간이 아코디언 key 에 들어가 이동하면 펼침이 리셋된다(#27)', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { getByText, queryByText, rerender } = await renderScreen()

    // 헤더 전체가 버튼이라 이름을 눌러도 같은 곳이 받는다(`aria-expanded` 는 자세히 보기 칩도
    // 갖고 있어 역할 질의로는 갈리지 않는다).
    await act(async () => {
      fireEvent.press(getByText('지내우시'))
    })
    expect(queryByText(주간보스이름)).toBeTruthy()

    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()], periodKey: '2026-07-09', loadedPeriodKey: '2026-07-09' })
    await act(async () => {
      rerender(화면트리())
    })

    expect(queryByText(주간보스이름)).toBeNull()
  })

  // 기간 조회는 새 값이 올 때까지 앞 기간 값을 들고 있다. 그 사이에 다시 마운트하면 앞 기간 자료를 새 카드로
  // 한 번 더 그려, 고가 카드의 오로라가 흰 바탕 뒤에 두 번 뜬다. key 의 기간은 자료가 선 기간이어야 한다.
  it('기간을 옮겨도 자료가 서기 전에는 카드를 다시 마운트하지 않는다', async () => {
    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()] })
    const { getByText, queryByText, rerender } = await renderScreen()

    await act(async () => {
      fireEvent.press(getByText('지내우시'))
    })
    expect(queryByText(주간보스이름)).toBeTruthy()

    mockStore({ status: 'loaded', periodState: 'recorded', rows: [보스행()], periodKey: '2026-07-09' })
    await act(async () => {
      rerender(화면트리())
    })

    expect(queryByText(주간보스이름)).toBeTruthy()
  })
})


// 카드는 네비게이션을 모르고 이 화면이 갈 길을 내려준다. 안 내려주면 팝오버의 버튼이 조용히
// 사라지므로, 그 배선을 여기서 지킨다.
describe('조회 불가 카드의 캐릭터 관리로 이동', () => {
  it('팝오버 버튼을 누르면 피커를 열어 둔 채 설정 탭으로 보낸다', async () => {
    mockStore({
      characterIssues: { stranded: 'unavailable' },
      unqueryableCards: [{ ocid: 'stranded', characterName: '지내우시', imageUrl: null }],
    })

    const { getByTestId, getByText } = await renderScreen()
    await act(async () => {
      fireEvent.press(getByTestId('character-issue-amount'))
    })
    await act(async () => {
      fireEvent.press(getByText('캐릭터 관리로 이동'))
    })

    expect(navigate).toHaveBeenCalledWith('Main', {
      screen: 'Groups',
      params: { screen: 'Settings', params: { openPicker: true } },
    }, { pop: true })
  })
})

// 과거 기간의 카드는 전부 기록에서 생긴다(빈 카드는 현재 기간에서만 만들어진다). 받아 둔
// 사실 위에 조회 불가 표식을 얹지 않는다.
describe('조회 불가 표식은 현재 기간에서만 선다', () => {
  const 조회불가 = { characterIssues: { 'ocid-1': 'unavailable' as const } }

  it('기록이 있는 과거 기간 카드에는 표식을 안 그린다', async () => {
    mockStore({
      ...조회불가,
      status: 'loaded',
      periodState: 'recorded',
      periodKey: '2026-07-09',
      loadedPeriodKey: '2026-07-09',
      rows: [보스행({ periodKey: '2026-07-09' })],
    })

    const { queryByTestId } = await renderScreen()

    expect(queryByTestId('character-issue-badge')).toBeNull()
    expect(queryByTestId('character-issue-amount')).toBeNull()
  })

  it('현재 기간에서는 그대로 선다', async () => {
    mockStore({ ...조회불가, status: 'loaded', periodState: 'recorded', rows: [보스행()] })

    const { getByTestId } = await renderScreen()

    expect(getByTestId('character-issue-badge')).toBeTruthy()
  })
})

describe('태블릿의 두 칸', () => {
  /** 창 크기를 바꾼다. 그려 둔 화면을 돌리는 케이스가 있어, 바뀐 것을 화면에 알리는 `set` 을 쓴다 */
  function 창(width: number, height: number): void {
    const size = { width, height, scale: 2, fontScale: 1 }
    Dimensions.set({ window: size, screen: size })
  }
  const 폰 = Dimensions.get('window')
  // 화면이 아직 서 있어 크기가 바뀌면 다시 그린다.
  afterEach(() => act(async () => Dimensions.set({ window: 폰, screen: 폰 })))

  const 두번째보스이름 = bossNameOf(다른주간보스, 다른주간보스)
  const 두캐릭터: Partial<화면값> = {
    periodState: 'recorded',
    trackedOcids: ['ocid-1', 'ocid-2'],
    rows: [보스행(), 보스행({ ocid: 'ocid-2', characterName: '두번째', bossKey: 다른주간보스 })],
  }

  /** 왼쪽 목록에서 캐릭터를 누른다 */
  async function 고른다(view: Awaited<ReturnType<typeof renderScreen>>, name: string): Promise<void> {
    await act(async () => {
      fireEvent.press(within(view.getByTestId('profit-character-list')).getByText(name))
    })
  }

  async function 다시그린다(view: Awaited<ReturnType<typeof renderScreen>>, store: Partial<화면값>): Promise<void> {
    mockStore(store)
    await act(async () => {
      view.rerender(화면트리())
    })
  }

  const 오른쪽이름 = (view: Awaited<ReturnType<typeof renderScreen>>, name: string) =>
    within(view.getByTestId('character-detail-card')).queryByText(name)

  it('처음에는 첫 캐릭터의 보스가 오른쪽에 서고, 다른 카드를 누르면 그 캐릭터로 바뀐다', async () => {
    창(1180, 820)
    mockStore(두캐릭터)
    const view = await renderScreen()

    expect(오른쪽이름(view, '지내우시')).toBeTruthy()
    expect(view.getByText(주간보스이름)).toBeTruthy()

    await 고른다(view, '두번째')

    expect(오른쪽이름(view, '두번째')).toBeTruthy()
    expect(view.getByText(두번째보스이름)).toBeTruthy()
    expect(view.queryByText(주간보스이름)).toBeNull()
  })

  it('기간과 탭을 옮겨도 고른 캐릭터가 그대로다. 목록에서 사라지면 첫 캐릭터다', async () => {
    창(820, 1180)
    mockStore(두캐릭터)
    const view = await renderScreen()
    await 고른다(view, '두번째')

    await 다시그린다(view, { ...두캐릭터, periodKey: '2026-07-09', loadedPeriodKey: '2026-07-09' })
    expect(오른쪽이름(view, '두번째')).toBeTruthy()

    await 다시그린다(view, {
      ...두캐릭터,
      tab: 'monthly',
      loadedTab: 'monthly',
      periodKey: CURRENT_MONTHLY,
      loadedPeriodKey: CURRENT_MONTHLY,
      rows: [],
      weeklySubtotals: [주차소계(), 주차소계({ ocid: 'ocid-2', characterName: '두번째' })],
    })
    expect(오른쪽이름(view, '두번째')).toBeTruthy()

    // 총 수입은 앞과 같게 둔다. 달라지면 숫자가 굴러가는 동안 테스트가 끝난다.
    await 다시그린다(view, {
      ...두캐릭터,
      periodKey: '2026-07-02',
      loadedPeriodKey: '2026-07-02',
      rows: [보스행({ payoutMeso: 10_000_000 })],
    })
    expect(오른쪽이름(view, '지내우시')).toBeTruthy()
  })

  // 보스 줄이 드롭 시트의 열림을 든다. 방향마다 다른 상자로 그리면 돌리는 순간 시트가 닫히고 고르던 드롭이 사라진다.
  it('보스 줄은 세로에서 한 열, 가로에서 두 열이고 돌려도 연 드롭 시트가 닫히지 않는다', async () => {
    창(820, 1180)
    mockStore({ ...두캐릭터, rows: [보스행(), 보스행({ bossKey: 다른주간보스 })] })
    const view = await renderScreen()
    const 칸폭들 = (): unknown[] =>
      view.getAllByTestId('accordion-row-cell').map((cell) => flattenStyle(cell.props.style).width)

    expect(칸폭들()).toEqual(['100%', '100%'])
    await act(async () => {
      fireEvent.press(view.getAllByLabelText(/드롭 아이템 관리$/)[0])
    })
    expect(view.getByText('추가 완료')).toBeTruthy()

    await act(async () => {
      창(1180, 820)
    })

    expect(칸폭들()).toEqual(['50%', '50%'])
    expect(view.getByText('추가 완료')).toBeTruthy()
  })

  describe('금액을 말할 수 없는 카드', () => {
    const 조회불가: Partial<화면값> = {
      ...두캐릭터,
      characterIssues: { 'ocid-1': 'unavailable' },
      unqueryableCards: [{ ocid: 'ocid-1', characterName: '지내우시', imageUrl: null }],
    }

    it('고르지 않는다. 처음에도 그다음 카드가 서고 눌러도 그대로다', async () => {
      창(1180, 820)
      mockStore({ ...조회불가, rows: [보스행({ ocid: 'ocid-2', characterName: '두번째', bossKey: 다른주간보스 })] })
      const view = await renderScreen()

      expect(오른쪽이름(view, '두번째')).toBeTruthy()
      await 고른다(view, '지내우시')
      expect(오른쪽이름(view, '두번째')).toBeTruthy()
    })

    it('그 카드뿐이면 오른쪽이 빈다', async () => {
      창(1180, 820)
      mockStore({ ...조회불가, rows: [] })
      const view = await renderScreen()

      expect(view.getByTestId('character-accordion')).toBeTruthy()
      expect(view.queryByTestId('character-detail-card')).toBeNull()
    })
  })

  // 폭 600 의 태블릿은 오른쪽 칸이 288 이라 보스 줄의 금액이 카드 밖으로 넘친다.
  it('오른쪽 칸이 315 보다 좁아지는 태블릿은 폰처럼 누르면 펼쳐지는 카드다', async () => {
    창(626, 1000)
    mockStore(두캐릭터)
    const view = await renderScreen()

    expect(view.queryByTestId('profit-character-list')).toBeNull()
    expect(view.getAllByTestId('accordion-chevron')).toHaveLength(2)

    await act(async () => 창(627, 1000))
    expect(view.getByTestId('profit-character-list')).toBeTruthy()
  })

  it('접는 폰을 폈다 접으면 폰의 접힌 카드로 돌아온다', async () => {
    창(820, 1180)
    mockStore(두캐릭터)
    const view = await renderScreen()

    await act(async () => {
      창(폰.width, 폰.height)
    })

    expect(view.queryByTestId('character-detail-card')).toBeNull()
    expect(view.getAllByTestId('accordion-chevron')).toHaveLength(2)
    expect(view.queryByText(주간보스이름)).toBeNull()
  })
})
