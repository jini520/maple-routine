// 첫 화면 `today`의 **배선**.
//
// 이 화면에는 판정이 한 줄도 없다. 조립은 `view-model.ts`(그 테스트), 그림은 위젯마다(각자의
// 테스트), 좌표는 `WidgetGrid`(그 테스트)가 이미 본다. 그래서 여기서 묻는 것은 넷뿐이다.
//
// ① **어느 문으로 조회하는가**. 진입은 포커스에 만료된 회차만 다시 받는 `useRefetchStaleOnFocus` 이고,
//    신선해도 받는 `pullRefresh` 는 진입에서 부르지 않는다.
//    **신선도 자체는 여기서 못 본다**. 그것은 쿼리의 `staleTime` 계약이라 `schedule-query.spec.ts` 가 지킨다.
//    화면이 보장할 수 있는 것은 **어느 문을 쓰는가** 이고, 그 문이 바뀌면 TTL 이 통째로 사라진다.
// ② **당김이 `pullRefresh` 와 앱 공지 조회 둘인가**. 회차 · 13일 창 · 오늘 강화의 순서는 `pull.spec.ts` 가 본다.
// ③ **캐시가 비어도 서는가**. 콜드 스타트에 위젯이 전부 빈 상태로 선다.
// ④ **어느 열쇠를 읽는가**. 이번 주 수입은 이번 주 범위의 가계부 쿼리이고, 주가 바뀌면 다음 범위를 읽는다.
import { act, fireEvent, screen, within } from '@testing-library/react-native'

import { useDropHistory, type DropHistory } from '@maple-routine/core/features/boss-profit/drop-history-query'
import { useBossProfitPeriod } from '@maple-routine/core/features/boss-profit/period-query'
import type { PeriodSnapshot } from '@maple-routine/core/features/boss-profit/period-snapshot'
import { useBossProfitRound, type BossProfitRound } from '@maple-routine/core/features/boss-profit/round-view'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/store'
import { refreshNoticeKinds } from '@maple-routine/core/features/notice/notice-query'
import { useSettlementBanner } from '@maple-routine/core/features/settlement/query'
import { useBossSchedulerStore, type BossCharacterView } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule, type BossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useContentSchedulerStore, type ContentCharacterView } from '@maple-routine/core/features/content-scheduler/store'
import { useContentSchedule, type ContentSchedule } from '@maple-routine/core/features/content-scheduler/use-content-schedule'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { pullRefresh } from '@maple-routine/core/features/refresh/pull'
import { useCharacterProfiles } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import type { MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import type { DropHistoryPeriodGroup, DropHistoryRecord } from '@maple-routine/core/lib/drop/drop-history'
import { useTodaySharedMapleIdStore } from '@maple-routine/core/features/today/shared-maple-id'
import { getRepresentativeCharacter, setRepresentativeCharacter } from '@maple-routine/core/storage/character-selection'
import type { CharacterBasicProfile, DailyContent, WeeklyContent } from '@maple-routine/core/types'

import { leavePage } from '../../../components/__tests__/leave-page'
import { TestPage } from '../../../components/__tests__/TestPage'
import { renderOverlay } from '../../../components/__tests__/render-atom'
import { useRefetchStaleOnFocus } from '../../../hooks/useRefetchStaleOnFocus'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { TodayScreen } from '../TodayScreen'

// 스케줄 · 프로필 · 이번 주 보스 수익 · 드롭 기록 · 이번 주 가계부는 쿼리 캐시에서 온다. 이 하네스에는 쿼리 클라이언트가
// 없어 캐시를 보는 훅을 전부 세우고, 신선해도 받는 `pullRefresh` 도 세운다. 포커스의 만료 재조회도 훅이라 무엇으로
// 불렸는가만 본다.
jest.mock('@maple-routine/core/features/content-scheduler/use-content-schedule', () => ({ useContentSchedule: jest.fn() }))
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({ useBossSchedule: jest.fn() }))
// `useScheduleQueries` 는 로딩 모달이 캐시가 비었는지 볼 때만 쓴다. 이 스위트는 모달을 띄우지 않으므로 찬 캐시로 둔다.
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  useCharacterProfiles: jest.fn(),
  useScheduleQueries: () => ({
    status: 'loaded',
    error: null,
    trackedOcids: [],
    snapshot: { ocids: [], schedules: new Map(), basics: new Map(), round: undefined },
  }),
}))
jest.mock('@maple-routine/core/features/refresh/pull', () => ({ pullRefresh: jest.fn() }))
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: jest.fn(() => null) }))
jest.mock('@maple-routine/core/features/boss-profit/period-query', () => ({ useBossProfitPeriod: jest.fn() }))
jest.mock('@maple-routine/core/features/boss-profit/round-view', () => ({ useBossProfitRound: jest.fn() }))
jest.mock('@maple-routine/core/features/boss-profit/drop-history-query', () => ({
  useDropHistory: jest.fn(),
}))
jest.mock('@maple-routine/core/features/cashbook/ledger-query', () => ({ useLedgerDays: jest.fn() }))
jest.mock('../../../hooks/useRefetchStaleOnFocus', () => ({ useRefetchStaleOnFocus: jest.fn() }))
// **훅만 갈아끼우고 나머지는 실물을 남긴다.** 스토어 모듈은 훅 말고도 순수 헬퍼를 내보내는데
// (`partySizeKey`) 그것을 이 화면이 아니라 **뷰모델이 부르는 계산기**가 쓴다.
// 통째로 목으로 덮으면 그 헬퍼가 `undefined` 가 되어 조립이 렌더 도중 죽는다(실제로 그렇게 갔다).
jest.mock('@maple-routine/core/features/content-scheduler/store', () => ({
  ...jest.requireActual('@maple-routine/core/features/content-scheduler/store'),
  useContentSchedulerStore: jest.fn() }))
jest.mock('@maple-routine/core/features/boss-scheduler/store', () => ({
  ...jest.requireActual('@maple-routine/core/features/boss-scheduler/store'),
  useBossSchedulerStore: jest.fn() }))
// `useFocusEffect` 는 내비게이션 컨텍스트를 요구한다. 이 하네스는 화면 하나만 띄우므로
// **포커스를 이펙트로 흉내 낸다**(마운트 = 첫 포커스, 실제 동작과 같은 순서다).
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (callback: () => void | (() => void)) => {
    const react = require('react') as typeof import('react')
    react.useEffect(callback, [callback])
  } }))
// 대표 표식은 선택 스토어가 든다. 스토어는 실물이고 그 밑의 저장소만 막는다. 포트가 주입되지 않은
// 이 하네스에서 실물 저장소를 부르면 던진다.
jest.mock('@maple-routine/core/storage/character-selection', () => ({
  ...jest.requireActual('@maple-routine/core/storage/character-selection'),
  getRepresentativeCharacter: jest.fn(),
  setRepresentativeCharacter: jest.fn() }))
jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
// 배너 셋과 파티 약속은 쿼리 훅을 본다. 이 하네스에는 쿼리 클라이언트가 없어 훅을 세운다. 배너 자체의 동작은
// `NoticeBanner.test.tsx` · `SettlementBanner.test.tsx` · `ManualCompletionBanner.test.tsx` 가 본다.
jest.mock('@maple-routine/core/features/notice/notice-query', () => ({
  useNoticeBanner: jest.fn(() => ({ notice: null, dismiss: jest.fn() })),
  refreshNoticeKinds: jest.fn(async () => ({ allFailed: false })) }))
jest.mock('@maple-routine/core/features/settlement/query', () => ({
  useSettlementBanner: jest.fn(() => ({ visible: false, dismiss: jest.fn() })) }))
jest.mock('@maple-routine/core/features/manual-completion/query', () => ({
  useManualCompletionBanner: jest.fn(() => ({ visible: false, dismiss: jest.fn() })) }))
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  usePartyAppointments: jest.fn(() => ({ appointments: [], loaded: true })),
  useParties: jest.fn(() => ({ parties: [], storedParties: [] })),
}))
jest.mock('@maple-routine/core/features/market/query', () => ({ useMaspi: jest.fn(() => undefined) }))
const mockTutorial = jest.fn<void, [string, { ready: boolean }]>()
jest.mock('../../tutorial/use-screen-tutorial', () => ({
  useScreenTutorial: (page: string, state: { ready: boolean }) => mockTutorial(page, state),
}))

const mockedContent = jest.mocked(useContentSchedule)
const mockedBoss = jest.mocked(useBossSchedule)
const mockedProfiles = jest.mocked(useCharacterProfiles)
const mockedPullRefresh = jest.mocked(pullRefresh)
const mockedFetchedAt = jest.mocked(useRealtimeFetchedAt)
const mockedRefetchStaleOnFocus = jest.mocked(useRefetchStaleOnFocus)
const mockedContentStore = jest.mocked(useContentSchedulerStore)
const mockedBossStore = jest.mocked(useBossSchedulerStore)
const mockedPeriod = jest.mocked(useBossProfitPeriod)
const mockedRound = jest.mocked(useBossProfitRound)
const mockedDropHistory = jest.mocked(useDropHistory)
const mockedLedgerDays = jest.mocked(useLedgerDays)
const mockedGetRepresentative = jest.mocked(getRepresentativeCharacter)
const mockedSetRepresentative = jest.mocked(setRepresentativeCharacter)
const mockedNavigation = jest.mocked(useScreenNavigation)

// 2026-08-17(월) 12:00 KST. `view-model.test.ts` 와 같은 시각이라 주간 기간 키가 2026-08-13 이다.
// 시각을 고정하지 않으면 초기화 카운트다운이 회차마다 달라 스냅샷이 못 선다.
const NOW = new Date('2026-08-17T03:00:00.000Z')
const WEEK_KEY = '2026-08-13'
const OCIDS = ['ocid-1', 'ocid-2', 'ocid-3', 'ocid-4']

// 훅 · 스토어 목
//
// 스케줄 훅 둘은 캐시의 캐릭터 뷰(보스는 직접 완료도)를, 스토어 둘은 기기 값(수동 추적 · 파티 인원)을 낸다. 이번 주 보스
// 수익 · 회차 표식 · 드롭 기록 · 가계부는 쿼리 훅이 낸다. 전부 **상태 + 함수** 를 그대로 돌려주면 된다.

function setStores(
  overrides: {
    content?: Partial<ContentSchedule>
    boss?: Partial<BossSchedule>
    contentStore?: Record<string, unknown>
    bossStore?: Record<string, unknown>
    /** 이번 주 기간 스냅샷. 이 화면이 읽는 것은 보고 있는 기간이 아니라 **이번 주** 다. */
    period?: Partial<PeriodSnapshot>
    round?: Partial<BossProfitRound>
    dropHistory?: Partial<DropHistory>
  } = {},
): void {
  mockedContent.mockReturnValue({
    status: 'loaded',
    characters: [],
    error: null,
    trackedOcids: null,
    refresh: jest.fn(),
    ...overrides.content })

  mockedBoss.mockReturnValue({
    status: 'loaded',
    characters: [],
    error: null,
    trackedOcids: null,
    manualCompletedByOcid: {},
    refresh: jest.fn(),
    ...overrides.boss })

  const contentStore = { manualTrackedByOcid: {}, ...overrides.contentStore }
  mockedContentStore.mockImplementation(((selector: (state: unknown) => unknown) => selector(contentStore)) as never)

  const bossStore = { manualTrackedByOcid: {}, ...overrides.bossStore }
  mockedBossStore.mockImplementation(((selector: (state: unknown) => unknown) => selector(bossStore)) as never)

  mockedPeriod.mockReturnValue({
    snapshot: {
      rows: [],
      dropsByRowKey: {},
      weeklySubtotals: [],
      periodState: 'recorded',
      periodPendingAggregation: false,
      canGoPreviousPeriod: false,
      unqueryableCards: [],
      ...overrides.period,
    },
    loadedTab: 'weekly',
    loadedPeriodKey: WEEK_KEY,
    isWindowSyncing: false,
  })

  mockedRound.mockReturnValue({
    characterIssues: {},
    staleCharacterNames: [],
    hasNetworkFailure: false,
    status: 'loaded',
    error: null,
    ...overrides.round,
  })

  mockedDropHistory.mockReturnValue({
    status: 'ready',
    groups: [],
    drought: null,
    charactersByOcid: {},
    reload: jest.fn().mockResolvedValue(undefined),
    ...overrides.dropHistory,
  })

  mockedLedgerDays.mockReturnValue({ days: {}, isFetching: false })
}

// 값 픽스처

function daily(overrides: Partial<DailyContent> = {}): DailyContent {
  return {
    contentKey: 'daily_quest_lacheln',
    apiName: '[일일 퀘스트] 레헬른의 평온한 밤',
    kind: 'quest',
    isRegistered: true,
    nowCount: 0,
    maxCount: 0,
    questState: 0,
    ...overrides }
}

function weekly(overrides: Partial<WeeklyContent> = {}): WeeklyContent {
  return {
    contentKey: 'weekly_quest_critias',
    apiName: '[주간 퀘스트] 크리티아스 주간 임무',
    kind: 'quest',
    isRegistered: true,
    nowCount: 0,
    maxCount: 0,
    questState: 0,
    ...overrides }
}

function matchedBoss(overrides: Partial<MatchedBoss> = {}): MatchedBoss {
  return {
    bossKey: 'lotus',
    apiName: '스우',
    difficulty: 'normal',
    cycle: 'weekly',
    isRegistered: true,
    isComplete: false,
    ownComplete: false,
    portraitAssetId: null,
    isSeasonBoss: false,
    ...overrides }
}

function contentView(ocid: string, index: number): ContentCharacterView {
  return {
    ocid,
    characterName: `캐릭터${index}`,
    // 캐릭터마다 남은 개수가 달라야 정렬(남은 개수 많은 순)이 스냅샷에 드러난다.
    dailyContents: [daily(), daily({ contentKey: 'monster_park', apiName: '몬스터파크', questState: index % 2 === 0 ? 2 : 0 })],
    weeklyContents: [weekly({ questState: index % 2 === 0 ? 2 : 0 })],
    isStale: false,
    syncedAt: NOW.toISOString(),
    error: null }
}

function bossView(ocid: string, index: number): BossCharacterView {
  return {
    ocid,
    characterName: `캐릭터${index}`,
    weeklyBosses: [matchedBoss({ isComplete: index % 2 === 0 }), matchedBoss({ bossKey: 'damien', apiName: '데미안' })],
    monthlyBosses: [matchedBoss({ bossKey: 'black_mage', apiName: '검은 마법사', cycle: 'monthly' })],
    weeklyBossClearCount: index,
    weeklyBossClearLimitCount: 12,
    isStale: false,
    syncedAt: NOW.toISOString(),
    error: null }
}

function profitRow(ocid: string, index: number): BossProfitRow {
  return {
    ocid,
    characterName: `캐릭터${index}`,
    imageUrl: null,
    world: '스카니아',
    worldKey: 'scania',
    bossKey: 'lotus',
    bossName: '스우',
    difficulty: 'normal',
    cycle: 'weekly',
    periodKey: WEEK_KEY,
    periodLabel: '이번 주',
    priceMeso: 1_000_000 * index,
    maxPartySize: 6,
    partySize: 1,
    payoutMeso: 1_000_000 * index,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    isComplete: true, defeatedOn: null, source: 'auto' }
}

function dropRecord(overrides: Partial<DropHistoryRecord> = {}): DropHistoryRecord {
  return {
    ocid: 'ocid-1',
    bossKey: 'lotus',
    boss: '스우',
    difficulty: 'normal',
    periodKey: WEEK_KEY,
    dropRecordId: null,
    category: 'equipment',
    itemKey: null,
    itemName: '가디언 엔젤링',
    quantity: 1,
    ...overrides }
}

const 캐릭터_넷 = {
  content: {
    trackedOcids: OCIDS,
    characters: OCIDS.map((ocid, index) => contentView(ocid, index + 1)) },
  boss: {
    trackedOcids: OCIDS,
    characters: OCIDS.map((ocid, index) => bossView(ocid, index + 1)) },
  period: {
    // 이번 주 행은 주간 보스 + 그 주에 선 월간 보스다. 자르는 일은 기간 스냅샷이 했다.
    rows: OCIDS.map((ocid, index) => profitRow(ocid, index + 1)) },
  dropHistory: {
    groups: [
      {
        periodKey: WEEK_KEY,
        cycle: 'weekly',
        records: [
          dropRecord({ priceState: 'entered', priceMeso: 1_200_000_000, priceShare: 1 }),
          dropRecord({ itemKey: 'life_whetstone', itemName: '생명의 연마석', dropRecordId: null,
          category: 'consumable' }),
        ] },
    ] satisfies DropHistoryPeriodGroup[],
    drought: {
      periodKey: WEEK_KEY,
      cycle: 'weekly' as const,
      weeksSince: 0,
      records: [dropRecord({ priceState: 'entered', priceMeso: 1_200_000_000 })] } } }

/** 캐릭터마다 이름과 얼굴이 다른 프로필. 대표 카드와 머리 버튼이 누구를 그리는지 가를 수 있다. */
function profileOf(ocid: string): CharacterBasicProfile {
  const index = OCIDS.indexOf(ocid) + 1
  return {
    name: `캐릭터${index}`,
    level: 280 + index,
    imageUrl: `https://example.com/${index}.png`,
    accessFlag: true,
    world: '스카니아',
    expRate: 10 }
}

/** 추적 캐릭터 넷의 프로필. `useCharacterProfiles` 가 캐시에서 내는 모양 그대로다. */
const 프로필_넷: Record<string, CharacterBasicProfile> = Object.fromEntries(OCIDS.map((ocid) => [ocid, profileOf(ocid)]))

// 도우미

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

async function renderScreen(): Promise<Rendered> {
  // **`await` 가 계약이다**. RNTL 14 의 `render` 는 비동기다. 안 기다리면 아래 `act` 가 마운트보다
  // 먼저 돌아 **아무것도 안 그려졌는데 초록** 인 테스트가 된다(실제로 그렇게 한 번 갔다).
  const view = await renderOverlay(<TodayScreen />)
  // 대표 표식을 저장소에서 올리는 효과가 비동기로 돈다. 한 번 흘려보내야 마운트가 끝난다.
  await act(async () => {})
  return view
}

/** 스크롤 셸에 붙은 당겨서 새로고침 컨트롤. 스케줄러 테스트와 같은 자리다. */
function refreshControl(): { refreshing: boolean; onRefresh: () => void } {
  return screen.getByTestId('screen-scroll').props.refreshControl.props
}

beforeAll(() => {
  jest.useFakeTimers({ now: NOW })
})

afterAll(() => {
  jest.useRealTimers()
})

beforeEach(() => {
  // 모듈 목은 테스트 사이에 호출 기록이 남는다. 세는 것만 비운다.
  // 실물 `pullRefresh` 는 `Promise` 다. 당김이 `allSettled` 로 그 **끝** 을 기다린다.
  mockedPullRefresh.mockClear().mockResolvedValue(undefined)
  mockedRefetchStaleOnFocus.mockClear()
  mockedLedgerDays.mockClear()
  mockedFetchedAt.mockReturnValue(null)
  mockedProfiles.mockReturnValue({})
  mockedGetRepresentative.mockResolvedValue(null)
  mockedSetRepresentative.mockResolvedValue(undefined)
  // 스토어는 모듈 수명이라 앞 테스트가 쓴 대표가 남는다.
  useCharacterSelectionStore.setState({
    selectedOcidByPage: { content: null, boss: null },
    representativeOcid: null,
    isRepresentativeHydrated: false })
  useTodaySharedMapleIdStore.setState({ mapleId: null })
  mockedNavigation.mockReturnValue({ navigate: jest.fn(), goBack: jest.fn() } as never)
  useTrackingModeStore.setState({ mode: 'auto' })
  setStores()
})

describe('TodayScreen: 진입 조회', () => {
  // 이 화면은 탭이라 계속 살아 있고 마운트의 자동 조회는 한 번뿐이다. 돌아올 때는 만료된 회차만 다시 받는다.
  // 그 회차 하나를 컨텐츠 · 보스 · 프로필이 함께 본다.
  it('진입은 포커스에 만료된 스케줄 회차만 다시 받는다', async () => {
    await renderScreen()

    expect(mockedRefetchStaleOnFocus).toHaveBeenCalledWith(queryKeys.scheduleRound())
    expect(mockedRefetchStaleOnFocus).toHaveBeenCalledWith(['schedule-round'])
  })

  // 회귀 가드. 신선도는 쿼리의 `staleTime` 안에 있다. 진입이 `pullRefresh` 를 부르는 순간
  // 신선한 시간이 통째로 사라지고, 그 손실은 화면에서 아무 표시도 남기지 않는다.
  it('진입은 신선해도 받는 pullRefresh 를 부르지 않는다', async () => {
    setStores(캐릭터_넷)

    await renderScreen()

    expect(mockedPullRefresh).not.toHaveBeenCalled()
  })

  // 직접 완료 안내 줄과 공지 배너는 우리 서버 쿼리를 본다. 탭은 계속 살아 있어서, 배경에서 공지가 오거나 서버가 보스를
  // 열어도 포커스가 안 물으면 옛 값이 선다. 둘 다 만료된 것만 받는 문이고 넥슨을 안 탄다.
  it('포커스마다 만료된 직접 완료와 앱 공지 쿼리를 다시 받는다', async () => {
    await renderScreen()

    expect(mockedRefetchStaleOnFocus).toHaveBeenCalledWith(queryKeys.manualCompletion())
    expect(mockedRefetchStaleOnFocus).toHaveBeenCalledWith(queryKeys.notices('app'))
    // 신선해도 받는 동기화가 아니다.
    expect(mockedPullRefresh).not.toHaveBeenCalled()
  })
})

describe('TodayScreen: 튜토리얼', () => {
  it('캐릭터를 다 불러온 뒤에 뜨고, 추적하는 캐릭터가 없어도 뜬다', async () => {
    const ready = (): boolean => mockTutorial.mock.lastCall![1].ready
    setStores({ content: { status: 'loading', trackedOcids: ['ocid-1'] } })
    await renderScreen()
    expect(ready()).toBe(false)

    setStores({ content: { trackedOcids: ['ocid-1'], characters: [contentView('ocid-1', 1)] } })
    await renderScreen()
    expect(ready()).toBe(true)

    setStores({ content: { trackedOcids: [] } })
    await renderScreen()
    expect(ready()).toBe(true)
  })
})

// 이번 주 수입은 통계와 같은 가계부 쿼리를 읽는다. 전 기간이 아니라 이번 주 범위의 열쇠다.
describe('TodayScreen: 이번 주 수입이 읽는 기록', () => {
  it('이번 주 범위만 읽는다', async () => {
    await renderScreen()

    // 2026-08-17(월) KST. 이번 주는 목요일 2026-08-13 부터 수요일 2026-08-19 까지다.
    expect(mockedLedgerDays).toHaveBeenCalledWith({ from: '2026-08-13', to: '2026-08-19' })
  })
})

describe('TodayScreen: 수동 멤버십을 어느 스토어에서 읽는가', () => {
  it('컨텐츠 멤버십은 컨텐츠 스토어에서 읽는다. 보스 스토어의 사본이 아니다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })
    setStores({
      content: { trackedOcids: ['ocid-1'], characters: [contentView('ocid-1', 1)] },
      // character 범위 항목이어야 `남은 스케줄`에 남는다. 공유 컨텐츠는 별도 위젯으로 뗐다
      contentStore: {
        manualTrackedByOcid: {
          'ocid-1': [{ contentKey: 'daily_quest_road_of_vanishing', kind: 'daily' }] } },
      boss: { trackedOcids: ['ocid-1'], characters: [bossView('ocid-1', 1)] } })

    await renderScreen()

    // 일일 퀘스트라 기본 탭(일일)에서 바로 수치가 선다.
    expect(screen.queryAllByTestId('schedule-stats').length).toBeGreaterThan(0)
  })

  it('보스 멤버십은 보스 스토어에서 읽는다. 컨텐츠 스토어의 사본이 아니다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })
    setStores({
      content: { trackedOcids: ['ocid-1'], characters: [contentView('ocid-1', 1)] },
      boss: { trackedOcids: ['ocid-1'], characters: [bossView('ocid-1', 1)] },
      bossStore: {
        manualTrackedByOcid: { 'ocid-1': [{ bossKey: 'lotus', difficulty: 'normal', kind: 'boss' }] } } })

    await renderScreen()

    // 주간 보스라 **주간 탭**에서 선다. 위젯이 탭마다 다른 배열을 보므로
    // 기본 탭(일일)에는 이 캐릭터에 남은 것이 없다.
    expect(screen.queryAllByTestId('schedule-stats')).toHaveLength(0)

    await act(async () => {
      fireEvent.press(screen.getByLabelText('주간'))
    })

    expect(screen.queryAllByTestId('schedule-stats').length).toBeGreaterThan(0)
  })
})

describe('TodayScreen: 명시적 재조회', () => {
  // 당김은 신선해도 받는 `pullRefresh` 와 앱 공지 조회 **둘**이다. 회차 · 13일 창 · 오늘 강화가 `pullRefresh` 안에 있고,
  // 쓴 기록은 판을 올려 이번 주 수입 · 드롭 위젯의 쿼리를 무효화한다. 화면이 그 쿼리들을 따로 다시 읽지 않는다.
  it('당김은 pullRefresh 와 앱 공지 조회를 부른다', async () => {
    setStores(캐릭터_넷)
    await renderScreen()

    await act(async () => {
      refreshControl().onRefresh()
    })

    expect(mockedPullRefresh).toHaveBeenCalledTimes(1)
    expect(jest.mocked(refreshNoticeKinds)).toHaveBeenCalledWith(['app'])
  })

  // 회귀 가드. 조회 중 과 당겼다 는 다른 사실이다.
  //
  // `refreshing = status === 'loading'` 으로 두면 화면 마운트 하이드레이션만으로 인디케이터가
  // 프로그램적으로 열린다.
  it('조회 중이어도 인디케이터는 안 돈다', async () => {
    setStores({ ...캐릭터_넷, boss: { ...캐릭터_넷.boss, status: 'loading' } })

    await renderScreen()

    expect(refreshControl().refreshing).toBe(false)
  })
})

// 대표 표식은 선택 스토어가 든다. 화면 상태로 들던 때는 다시 읽는 계기가 추적 목록 변경과 당김
// 둘뿐이라, 캐릭터 관리에서 대표만 옮기고 돌아오면 당기기 전까지 옛 캐릭터가 남았다(#395). today 는
// 탭이라 캐릭터 관리를 다녀와도 다시 마운트되지 않는다.
describe('TodayScreen: 대표 표식', () => {
  it('다시 마운트하거나 당기지 않아도 대표를 바꾸면 대표 카드와 머리 첫 얼굴이 새 캐릭터다', async () => {
    setStores(캐릭터_넷)
    mockedProfiles.mockReturnValue(프로필_넷)

    await renderScreen()
    expect(screen.getByTestId('representative-name')).toHaveTextContent('캐릭터1')
    expect(screen.getByTestId('character-manage-face').props.source).toEqual([{ uri: 'https://example.com/1.png' }])

    // 캐릭터 관리의 저장이 서버가 받은 뒤에 부르는 것과 같은 문이다.
    mockedGetRepresentative.mockResolvedValue(OCIDS[2])
    await act(async () => {
      await useCharacterSelectionStore.getState().reloadRepresentative()
    })

    expect(screen.getByTestId('representative-name')).toHaveTextContent('캐릭터3')
    expect(screen.getByTestId('character-manage-face').props.source).toEqual([{ uri: 'https://example.com/3.png' }])
    expect(mockedPullRefresh).not.toHaveBeenCalled()
  })

  // 표식을 저장소에서 다시 읽으면 스토어와 두 벌이 되고, 늦게 온 읽기가 방금 바꾼 대표를 되돌린다.
  it('마운트도 당김도 표식을 저장소에서 읽지 않는다', async () => {
    setStores(캐릭터_넷)
    mockedProfiles.mockReturnValue(프로필_넷)
    mockedGetRepresentative.mockClear()

    await renderScreen()
    await act(async () => {
      refreshControl().onRefresh()
    })

    expect(mockedGetRepresentative).not.toHaveBeenCalled()
  })
})

// 공유 컨텐츠 위젯에서 고른 메이플 ID 는 today 에 있는 동안만 남는다. 떠나도 화면은 마운트된 채다.
describe('TodayScreen: 페이지를 떠날 때', () => {
  it('공유 컨텐츠 위젯에서 고른 메이플 ID 를 비운다', async () => {
    await renderOverlay(<TestPage><TodayScreen /></TestPage>)
    await act(async () => {
      useTodaySharedMapleIdStore.getState().select('maple-2')
    })

    await leavePage()

    expect(useTodaySharedMapleIdStore.getState().mapleId).toBeNull()
  })
})

describe('TodayScreen: 갱신 시각', () => {
  // 제목에 딸린 작은 글씨다. 제목 **줄 안**에 있으면 폭을 다투고, 그때 줄어드는 것은 제목이다.
  it('제목 줄이 아니라 그 아래에 선다', async () => {
    mockedFetchedAt.mockReturnValue('2026-09-08T05:03:22.000Z')
    setStores(캐릭터_넷)

    await renderScreen()

    const line = screen.getByTestId('data-freshness')
    expect(within(screen.getByTestId('page-header-title-row')).queryByTestId('data-freshness')).toBeNull()
    expect(within(screen.getByTestId('page-header')).getByTestId('data-freshness')).toBe(line)
  })

  // **자리는 지킨다.** 값이 들어오는 순간 줄이 생기면 헤더가 16 만큼 내려앉고 그 아래 화면
  // 전체가 한 번 밀린다. 콜드 스타트 첫 진입에서 실제로 일어난다.
  it('받은 적이 없으면 글자만 빈다', async () => {
    mockedFetchedAt.mockReturnValue(null)

    await renderScreen()

    expect(screen.getByTestId('data-freshness')).toHaveTextContent('')
  })
})

// 머리의 캐릭터 관리 버튼. **화면이 하는 일은 배선뿐**이라 여기서 보는 것은 그 버튼이 머리에
// 섰는가와 누르면 어디로 가는가 둘이다.
describe('TodayScreen: 머리의 캐릭터 관리 버튼', () => {
  it('제목 줄 오른쪽에 선다', async () => {
    setStores(캐릭터_넷)
    mockedProfiles.mockReturnValue(프로필_넷)

    await renderScreen()

    const trailing = screen.getByTestId('page-header-title-trailing')
    expect(within(trailing).getByLabelText('캐릭터 관리')).toBeTruthy()
  })

  // 설정 안쪽으로 들어가야 닿던 화면이다. 루트 스택 push 라 뒤로가기로 today 에 돌아온다.
  it('누르면 캐릭터 관리로 push 한다', async () => {
    const navigate = jest.fn()
    mockedNavigation.mockReturnValue({ navigate, goBack: jest.fn() } as never)
    setStores(캐릭터_넷)
    mockedProfiles.mockReturnValue(프로필_넷)

    await renderScreen()
    await act(async () => {
      fireEvent.press(screen.getByLabelText('캐릭터 관리'))
    })

    expect(navigate).toHaveBeenCalledWith('SettingsCharacters')
  })

  // 추적이 하나도 없는 첫 실행에서도 문은 열려 있어야 한다. 그때가 캐릭터를 고르러 갈 이유가
  // 가장 큰 순간이다. 얼굴이 없으면 사람 아이콘이 그 자리를 채운다.
  it('관리 대상이 없어도 버튼은 선다', async () => {
    await renderScreen()

    expect(screen.getByLabelText('캐릭터 관리')).toBeTruthy()
    expect(screen.getByTestId('character-manage-fallback')).toBeTruthy()
  })
})

describe('TodayScreen: 격자', () => {
  // 데이터가 없다고 타일을 빼지 않는다. 콜드 스타트(캐시 · 스토어 전부 빈 값)에서도
  // 전부 서고, 각자 자기 타일 안에서 빈 상태를 말한다. 다음 파티 스케줄은 회차가 없으면 맨 아래 줄의 등록 칸이다.
  it('캐시가 비어 있어도 위젯이 전부 선다', async () => {
    await renderScreen()

    expect(screen.getByTestId('widget-grid')).toBeTruthy()
    for (const id of [
      'representative-character',
      'reset-countdown',
      'crystal-limit',
      'shared-contents',
      'remaining-schedule',
      'weekly-income',
      'top-valuable-item',
      'unpriced-drops',
      'next-party-schedule',
    ]) {
      expect(screen.getByTestId(`widget-tile-${id}`)).toBeTruthy()
    }
  })

})

// 뷰모델은 렌더 때의 `now` 로 초기화 시각과 기간을 정한다. 경계가 지나도 화면이 다시 렌더되지
// 않으면 카운트다운이 0 에 멈추고 기간 값이 지난 기간을 말한다(이슈 #459).
//
// 다시 그리는 신호는 공용 타이머가 올리는 `useResetBoundaryTick` 이다. 타이머가 자정에 틱을 올리는 것은
// `reset-timer.spec.ts` 가 보고, 여기서는 그 틱에 이 화면이 다시 그리는가를 본다.
describe('TodayScreen: 초기화 경계', () => {
  afterEach(() => {
    jest.setSystemTime(NOW)
  })

  function 남은_시간(cycle: 'daily' | 'weekly'): string {
    const 타일 = within(screen.getByTestId(`reset-tiles-${cycle}`)).getAllByTestId('reset-tile-value')
    return 타일.map((node) => String(node.props.children)).join(':')
  }

  /** 시계를 `ms` 만큼 옮기고 공용 타이머가 자정에 하는 일(틱 올리기)을 한다. */
  async function 자정넘기기(ms: number): Promise<void> {
    await act(async () => {
      jest.advanceTimersByTime(ms)
      useResetBoundaryTick.setState((state) => ({ tick: state.tick + 1 }))
    })
  }

  it('일일 초기화가 지나면 다음 24시간부터 다시 센다', async () => {
    // 2026-08-17(월) 23:59:57 KST
    jest.setSystemTime(new Date('2026-08-17T14:59:57.000Z'))
    await renderScreen()
    expect(남은_시간('daily')).toBe('00:00:03')

    await 자정넘기기(5 * 1000)

    expect(남은_시간('daily')).toBe('23:59:58')
  })

  // 월간은 위젯이 안 그린다. 월간 경계에서의 값은 `view-model.test.ts` 가 본다.
  it('주간 초기화(목 00:00)가 지나면 다음 주기로 넘어간다', async () => {
    // 2026-08-19(수) 23:59:30 KST
    jest.setSystemTime(new Date('2026-08-19T14:59:30.000Z'))
    await renderScreen()

    await 자정넘기기(60 * 1000)

    expect(남은_시간('weekly')).toBe('06:23:59')
  })

  // 범위가 열쇠라 주가 바뀌면 다른 쿼리를 읽는다. 다시 그리지 않으면 지난 주 열쇠에 머문다.
  it('주간 초기화가 지나면 이번 주 수입이 새 주의 범위를 읽는다', async () => {
    // 2026-08-19(수) 23:59:58 KST. 이번 주 키는 2026-08-13, 다음 주 키는 2026-08-20
    jest.setSystemTime(new Date('2026-08-19T14:59:58.000Z'))
    await renderScreen()

    await 자정넘기기(5 * 1000)

    expect(mockedLedgerDays).toHaveBeenLastCalledWith({ from: '2026-08-20', to: '2026-08-26' })
  })
})

// 결산 줄이 공지 배너 **위**다. 공지는 읽을거리이고 결산 줄은 지금 화면의 값이 왜 안 맞는지를
// 말하므로, 그 줄이 값보다 먼저 와야 한다.
describe('TodayScreen: 결산 안내 줄', () => {
  // 모듈 목이라 돌려준 값이 케이스 사이로 샌다.
  beforeEach(() => {
    jest.mocked(useSettlementBanner).mockReturnValue({ visible: false, dismiss: jest.fn() })
  })

  it('결산 중이면 격자 위에 선다', async () => {
    jest.mocked(useSettlementBanner).mockReturnValue({ visible: true, dismiss: jest.fn() })

    await renderScreen()

    expect(screen.getByTestId('today-settlement-banner')).toBeTruthy()
  })
})
