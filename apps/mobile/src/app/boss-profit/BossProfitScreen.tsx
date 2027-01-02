/**
 * 보스 수익. 처치 보스 수익 · 기간 이동 · 캐릭터별 아코디언.
 *
 * 화면의 결정은 `docs/features/boss-profit.md` 가 가리키는 ADR 에 있다. 아래 주석은 코드가 실제로
 * 갈린 자리만 짚는다.
 *
 * 구조가 대신 지키는 것 여섯.
 *
 * - 하위 페이지가 루트 스택 push 라 이 화면이 트리에 남는다.
 * - 헤더가 흐름 안이라 뺄 자리가 없어 spacer 도 실측도 없다.
 * - `ScrollView` 가 기본값이라 문서 스크롤을 옮길 일이 없다.
 * - 헤더가 `ScreenScroll` 의 `header` 다.
 * - 당겨서 새로고침은 `ScreenScroll` 이 진다. 이 화면은 부를 함수만 준다.
 * - 하위 페이지가 덮어 아래 화면의 당김에 손가락이 안 닿는다.
 *
 * @see docs/features/boss-profit.md 의 `보스 수익 화면`
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import type { ScrollView } from 'react-native'
import { Image, Pressable, View } from 'react-native'

import { usePageLeave, usePageState } from '@maple-routine/core/features/page-visit/page-state'
import { appImage } from '@maple-routine/core/lib/assets/asset-lookup'

import { useBossProfitPeriod } from '@maple-routine/core/features/boss-profit/period-query'
import type { BossProfitWeeklySubtotal, CharacterCardStub } from '@maple-routine/core/features/boss-profit/period-snapshot'
import type { BossProfitRow } from '@maple-routine/core/features/boss-profit/rows'
import { useBossProfitRound } from '@maple-routine/core/features/boss-profit/round-view'
import { useBossProfitStore } from '@maple-routine/core/features/boss-profit/store'
import { usePeriodLoadErrorToast } from '@maple-routine/core/features/boss-profit/use-period-error-toast'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useQuerySubscribed } from '@maple-routine/core/features/query/subscription'
import { refreshSchedules } from '@maple-routine/core/features/schedule-sync/schedule-query'
import { useCharacterProfiles, useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { useRecordSummaryPrefetch } from '@maple-routine/core/features/server-sync/record-summary'
import { useRefetchStaleOnFocus } from '../../hooks/useRefetchStaleOnFocus'
import { useMapleIdOwners } from '@maple-routine/core/features/maple-id/use-maple-id-owners'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import { useMonthlyCrystalsUpToWeek } from '@maple-routine/core/features/boss-profit/monthly-crystals'
import {
  useScheduleSyncErrorToast,
  useStaleCharactersToast,
} from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import {
  formatBossProfitPeriodLabel,
  getCurrentBossProfitPeriod,
  isLatestPeriod,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import { FAB_CONTENT_GAP_PX, FAB_SPACE_PX } from '../../lib/fab-metrics'

import {
  AnimatedNumber,
  Button,
  ChevronDownIcon,
  ProfitIcon,
  Text,
} from '../../components/atoms'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { ErrorState } from '../../components/molecules/ErrorState/ErrorState'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { Segment } from '../../components/molecules/Segment/Segment'
import { tapFeedback } from '@maple-routine/core/native/haptics'
import { PeriodStepper } from '../../components/molecules/PeriodStepper/PeriodStepper'
import { ValuableDropMark } from '../../components/organisms/ValuableDropMark/ValuableDropMark'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { useTopSafeAreaPx } from '../../lib/safe-area'
import { useScreenLayout } from '../../lib/screen-layout'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useOpenTab } from '../../hooks/useOpenTab'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import type { BossProfitContextValue } from './boss-profit-context'
import { BossProfitContextProvider } from './boss-profit-context'
import { CharacterAccordion, CharacterDetailCard } from './CharacterAccordion'
import { characterListWidth } from './character-list-width'
import { DropPriceFab } from './DropPriceFab'
import { buildCharacterGroups, type CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import { characterCardFacts, periodSummaryFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { useManualCompletionBosses } from '@maple-routine/core/features/manual-completion/query'
import { CrystalSummaryChip } from './HeadlineChips'
import { useAnchoredPopover } from '../../hooks/useAnchoredPopover'
import { forgetCountUp } from '../../hooks/useCountUp'
import { ItemRevenuePopover } from './ItemRevenuePopover'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { useScreenTutorial } from '../tutorial/use-screen-tutorial'

/** 주기 탭. 값은 스토어의 `tab` 이고 화면에는 라벨이 선다. */
const BOSS_PROFIT_TABS = ['weekly', 'monthly'] as const
const BOSS_PROFIT_TAB_LABELS: Record<(typeof BOSS_PROFIT_TABS)[number], string> = {
  weekly: '주간',
  monthly: '월간',
}

/** 총 수익 내역 상자에 싣는 아이템 건수. 나머지는 한 줄로 접는다. */
const PERIOD_REVENUE_LIST_LIMIT = 10

// 아직 못 읽은 기간의 빈 값. 렌더마다 새 배열을 만들면 아래 메모가 매번 깨진다.
const EMPTY_ROWS: readonly BossProfitRow[] = []
const EMPTY_SUBTOTALS: readonly BossProfitWeeklySubtotal[] = []
const EMPTY_CARDS: readonly CharacterCardStub[] = []
const EMPTY_DROPS: Record<string, RecordedDrop[]> = {}

export function BossProfitScreen(): React.JSX.Element {
  const faq = useFaqSheet('profit')
  const tab = useBossProfitStore((state) => state.tab)
  const periodKey = useBossProfitStore((state) => state.periodKey)
  const setTab = useBossProfitStore((state) => state.setTab)
  const goToCurrentPeriod = useBossProfitStore((state) => state.goToCurrentPeriod)
  const followCurrentPeriod = useBossProfitStore((state) => state.followCurrentPeriod)
  const resetToCurrentWeek = useBossProfitStore((state) => state.resetToCurrentWeek)
  const goToPreviousPeriod = useBossProfitStore((state) => state.goToPreviousPeriod)
  const goToNextPeriod = useBossProfitStore((state) => state.goToNextPeriod)
  const retryPeriod = useBossProfitStore((state) => state.retryPeriod)
  const setRowParty = useBossProfitStore((state) => state.setRowParty)
  const partyPlans = useBossProfitStore((state) => state.partyPlans)
  const loadPartyPlans = useBossProfitStore((state) => state.loadPartyPlans)
  const setBossDrops = useBossProfitStore((state) => state.setBossDrops)
  const ledger = useLedgerData()
  useRecordSummaryPrefetch()
  // 추적 목록 · 회차의 실패 · 기간의 값 셋 다 쿼리 캐시에서 온다. 이 화면은 사본을 들지 않는다.
  const trackedOcids = useTrackedOcids()
  const profiles = useCharacterProfiles()
  const maintenance = useNexonMaintenanceStore((state) => state.active)
  const round = useBossProfitRound()
  const period = useBossProfitPeriod(tab, periodKey)
  const snapshot = period.snapshot
  const rows = snapshot?.rows ?? EMPTY_ROWS
  const weeklySubtotals = snapshot?.weeklySubtotals ?? EMPTY_SUBTOTALS
  const unqueryableCards = snapshot?.unqueryableCards ?? EMPTY_CARDS
  const dropsByRowKey = snapshot?.dropsByRowKey ?? EMPTY_DROPS
  const periodState = snapshot?.periodState ?? 'confirmedEmpty'
  const periodPendingAggregation = snapshot?.periodPendingAggregation ?? false
  const canGoPreviousPeriod = snapshot?.canGoPreviousPeriod ?? false
  // 불러오는 중은 둘이다. 이 기간을 아직 한 번도 못 읽었거나, 창 동기화를 기다린다.
  const isPeriodLoading = snapshot === null || period.isWindowSyncing

  // 이 화면은 안 보여도 마운트돼 있어 돌아올 때는 마운트가 아니라 포커스만 온다. 돌아올 때 회차가 만료됐으면 다시 받는다.
  useRefetchStaleOnFocus(queryKeys.scheduleRound())
  // 직접 완료를 열어 둔 보스. 이 화면의 단추가 그 목록을 본다. 들어올 때마다 서버에 묻는다. today 와 같은 쿼리라 두 화면을
  // 빠르게 오가도 서버는 한 번만 부른다.
  useRefetchStaleOnFocus(queryKeys.manualCompletion())

  /**
   * 당김은 **어느 기간에서도** 되고 **보던 기간을 안 떠난다**(사용자 지정).
   *
   * 전에는 최신 기간에서만 달렸다. 그때는 지난 기간의 값이 백필로 한 번 굳으면 다시 불러도
   * 안 바뀌었기 때문이다. 이제는 창이 못 받은 날짜가 남아 있을 수 있어 당기면 실제로 채워진다.
   *
   * **무엇을 다시 부를지는 부모 층이 정한다.** 이 화면은 부탁만 한다.
   */
  // 조각 둘만 고른다. 강화 사용 내역은 이 화면이 안 그리므로 한 달치는 안 받는다. 오늘 하루치는 `live` 에 든다.

  const openTab = useOpenTab()
  const navigation = useScreenNavigation()
  /**
   * 머리 아래 한 줄이 읽는 값. **실시간 데이터를 마지막으로 받은 시각 하나**다. 회차 쿼리의 받은 시각과 오늘 강화 수집의
   * 시각 중 늦은 쪽이라 화면마다 갈리지 않는다.
   */
  const fetchedAt = useRealtimeFetchedAt()
  const topSafeAreaPx = useTopSafeAreaPx()

  // 동기화 전체 실패는 토스트로 알린다. 기간 라벨·"n분 전" 표기가 남아 맥락은 화면에 있다.
  useScheduleSyncErrorToast(round.error, { onRetry: () => void refreshSchedules() })
  // 일부 캐릭터만 실패한 경우도 토스트다. 본문이 한 줄이라 이름을 나열하면 잘리므로 캐릭터 수만
  // 싣는다.
  useStaleCharactersToast(round.staleCharacterNames, round.hasNetworkFailure, () => void refreshSchedules())

  // 미완료 행이 그릴 파티 인원과 비율. 기록이 아니라 설정이라 기간 로드와 따로 읽는다. 이 화면 위에 연 보스 관리가 설정을
  // 바꾸므로 다시 보일 때마다 읽는다.
  const visible = useQuerySubscribed()
  useEffect(() => {
    if (!visible || trackedOcids === null) return
    void loadPartyPlans(trackedOcids, new Date())
  }, [visible, trackedOcids, loadPartyPlans])

  // 탭과 기간은 화면 밖 스토어에 있다.
  usePageLeave(() => {
    resetToCurrentWeek()
    // 총 수익 키에는 기간이 없어서, 기억을 남기면 다시 들어올 때 떠나기 전 기간의 금액에서 이번 주 금액으로 굴러간다.
    forgetCountUp('total|weekly')
    forgetCountUp('total|monthly')
  })

  // `null` 은 0명이 아니라 저장소를 아직 안 읽었다는 뜻이다. 둘을 묶으면 콜드 스타트 첫 페인트가
  // 아직 모르는 사실을 단정한다.
  const isEmpty = trackedOcids !== null && trackedOcids.length === 0

  // `now` 는 렌더당 한 번만 만든다. 두 번 호출하면 두 시각이 기간 경계를 사이에 두고 갈려
  // "현재 기간 판정"과 "기간 라벨"이 서로 다른 기간을 가리킬 수 있다.
  const now = new Date()
  const isCurrentPeriod = isLatestPeriod(tab, periodKey, now)
  /**
   * 오늘로 가는 길이 있나. `isCurrentPeriod` 는 `>=` 라 지금보다 앞선 키도 참이므로, **지금 그
   * 기간을 보고 있나**는 따로 묻는다.
   */
  const currentPeriodKey = getCurrentBossProfitPeriod(tab, now).periodKey
  const isOnCurrentPeriod = periodKey === currentPeriodKey

  // KST 자정을 넘기면 다시 그린다. 안 그리면 아래 `currentPeriodKey` 가 지난 기간에 머문다.
  useResetBoundaryTick()
  // 스토어의 기간은 앱을 켤 때 정해진다. 마운트할 때와 지금 기간이 바뀔 때, 지금 기간을 보던 중이었으면 새 기간으로 옮긴다.
  // 안 부르면 수요일에 켠 앱을 목요일에 열 때 지난주가 이번 주처럼 보인다.
  useEffect(() => {
    followCurrentPeriod(new Date())
  }, [currentPeriodKey, followCurrentPeriod])

  // 앞으로 갈 수 있나. 지금 기간이 하한이다.
  const canGoNext = !isCurrentPeriod

  // 최상단 이동이 쓰는 스크롤 주체.
  const scrollRef = useRef<ScrollView | null>(null)
  // 기간·탭이 바뀌면 최상단으로. 헤더가 sticky 가 아니라 그냥 콘텐츠라 오프셋과 어긋날 두
  // 값이 없다. 목적지는 0 이다.
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [tab, periodKey])

  // 아래 `usePeriodLoadErrorToast` 가 이 값을 읽으므로 조기 반환보다 위에서 계산한다. 순수
  // 함수라 위치를 올려도 결과가 같고, 토스트 조건과 화면 조건이 같은 값을 보게 된다.
  //
  // 그룹의 순서는 행의 순서(= 스토어의 레벨 내림차순)가 아니라 사용자가 캐릭터 관리에서 정한
  // 저장 배열 순서다. 캐릭터 안쪽 보스 순서는 안 건드린다. 바뀌는 것은 카드가 서는 차례뿐이다.
  // 조회할 수 없게 된 캐릭터는 행이 0개라 카드가 안 선다. 그 자리를 비우면 화면이 빠진 것과
  // 0원인 것을 같게 말하므로, 이번 주 목록에 한해 빈 카드를 세우고 배지가 이유를 말한다
  // (스토어가 그 자리에서만 채운다).
  const characterGroups = orderByTracked(
    buildCharacterGroups([...rows], [...weeklySubtotals], [...unqueryableCards]),
    trackedOcids ?? [],
  )

  // 기간 로드 실패는 카드가 있을 때만 토스트다. 카드가 없으면 문구가 사라진 자리에 빈 칸이
  // 남으므로 아래에서 `ErrorState` 를 그린다.
  usePeriodLoadErrorToast({
    isFailed: periodState === 'failed' && characterGroups.length > 0,
    isLoading: isPeriodLoading,
    periodKey,
    onRetry: () => void retryPeriod(),
  })

  // 주간 탭 칩의 월간 몫은 **그 주가 끝날 때까지의 그 달 누적**이다. 행에는 그 주에 선 월간 보스만
  // 있어 기록에서 따로 센다. 세는 캐릭터는 카드가 선 캐릭터 - 칩의 주간 몫과 같은 범위다.
  // 결정석 한도는 메이플 ID 마다 따로다. 소속을 읽기 전에는 메이플 ID 를 가르지 않는다.
  const mapleIds = useMapleIdOwners(trackedOcids ?? [])
  const monthlyCrystalsUpToWeek = useMonthlyCrystalsUpToWeek(
    characterGroups.map((group) => group.ocid),
    tab === 'weekly' ? periodKey : null,
    mapleIds?.ofOcid ?? null,
  )

  const openedBosses = useManualCompletionBosses()
  useScreenTutorial('boss-profit', { ready: isEmpty || (!isPeriodLoading && (periodState !== 'failed' || characterGroups.length > 0)) })

  if (isEmpty) {
    // 헤더 셸을 쓰지 않는 가지라(제목 줄이 목록 없이 혼자 선다) 상단 안전영역을 여기서 먹는다.
    // 높이는 `flex-1` 이다. 탭 상자가 이미 탭바를 뺀 크기다.
    return (
      <View testID="screen-Profit" className="flex-1 p-4" style={{ paddingTop: topSafeAreaPx }}>
        {/* 헤더 셸을 안 쓰는 가지에서도 제목 줄은 같은 프리미티브다. */}
        <PageHeaderTitleRow>
          <Text className="text-lg font-bold text-text">보스 수입</Text>
          <FaqButton sheet={faq} />
        </PageHeaderTitleRow>

        <View className="flex-1 items-center justify-center">
          <EmptyState
            size="page"
            icon="leaf"
            title="추적 중인 캐릭터가 없습니다"
            description="설정에서 캐릭터를 선택하면 수입 현황을 확인할 수 있습니다"
            action={{
              label: '캐릭터 선택하러 가기',
              // 피커를 열어 둔 채로 설정 탭에 보낸다.
              onClick: () => openTab('Settings', { openPicker: true }),
            }}
          />
        </View>
      </View>
    )
  }

  // 기간·탭 맥락과 스토어 바인딩을 자손에게 내린다. 이 열 개는 4단계를 타고 내려가며 51지점을
  // 만들고 있었다. 참조 동일성을 위한 메모이제이션은 하지 않는다.
  const bossProfitContext: BossProfitContextValue = {
    tab,
    periodKey,
    loadedTab: period.loadedTab,
    loadedPeriodKey: period.loadedPeriodKey,
    now,
    dropsByRowKey,
    partyPlans,
    characterIssues: round.characterIssues,
    openedBosses,
    setRowParty,
    setBossDrops,
    onRetryPeriod: () => void retryPeriod(),
  }

  return (
    <BossProfitView
      context={bossProfitContext}
      groups={characterGroups}
      state={isPeriodLoading ? 'loading' : periodState === 'failed' ? 'failed' : 'loaded'}
      pendingAggregation={periodPendingAggregation}
      // 이름을 모르는 캐릭터는 카드를 만들지 않는다. 한 명도 모르면 기록이 있어도 카드가 없다.
      awaitsCharacterNames={maintenance && Object.keys(profiles).length === 0}
      isOnCurrentPeriod={isOnCurrentPeriod}
      // 이전 이동 가능 여부는 스토어가 매 기간 로드 시 계산해 둔 값으로 판단한다. 조회 불가능하고
      // 캐시 기록도 없는 기간에 착지하지 않도록 막는다.
      canGoPrevious={canGoPreviousPeriod}
      canGoNext={canGoNext}
      monthlyCrystals={monthlyCrystalsUpToWeek ?? undefined}
      mapleIds={mapleIds}
      fetchedAt={fetchedAt}
      totalIdentity={`total|${period.loadedTab}`}
      scrollRef={scrollRef}
      banner={<NexonMaintenanceBanner testID="profit-maintenance-banner" />}
      fab={tab === 'weekly' && <DropPriceFab periodKey={periodKey} />}
      onRefresh={() => ledger.reload(['live', 'window'])}
      onSelectTab={setTab}
      onPrevious={goToPreviousPeriod}
      onNext={goToNextPeriod}
      onCurrent={() => void goToCurrentPeriod()}
      onOpenBossManage={() => navigation.navigate('BossManage')}
      // 피커를 열어 둔 채로 설정 탭에 보낸다(빈 상태 CTA 와 같은 길).
      onOpenCharacterManage={() => openTab('Settings', { openPicker: true })}
    />
  )
}

export interface BossProfitViewProps {
  context: BossProfitContextValue
  groups: readonly CharacterGroup[]
  state: 'loading' | 'failed' | 'loaded'
  /** 아직 집계 안 된 날이 있나 */
  pendingAggregation: boolean
  /** 넥슨이 점검 중이라 추적 캐릭터의 이름을 하나도 모르는가. 카드가 없을 때 처치한 보스가 없다는 말을 대신한다 */
  awaitsCharacterNames?: boolean
  isOnCurrentPeriod: boolean
  canGoPrevious: boolean
  canGoNext: boolean
  monthlyCrystals: React.ComponentProps<typeof CrystalSummaryChip>['monthlyByWorld']
  mapleIds: React.ComponentProps<typeof CrystalSummaryChip>['mapleIds']
  fetchedAt: React.ComponentProps<typeof PageHeaderTitleRow>['fetchedAt']
  /** 총 수입 숫자가 굴러가는 열쇠. 기간이 바뀌어도 같은 자리의 같은 뜻을 가진 숫자라 기간을 넣지 않는다 */
  totalIdentity: string
  /** 펼친 채로 시작하는 캐릭터 */
  openedOcid?: string
  scrollRef?: Ref<ScrollView>
  banner?: ReactNode
  /** 오른쪽 아래에 떠 있는 버튼. 아이템 가격 입력으로 가는 문이고 주간 탭에만 선다(사용자 지정) */
  fab?: ReactNode
  onRefresh?: () => Promise<void>
  onSelectTab: (tab: BossProfitContextValue['tab']) => void
  onPrevious: () => void
  onNext: () => void
  onCurrent: () => void
  onOpenBossManage: () => void
  onOpenCharacterManage: () => void
}

/** 값을 받아 그리기만 하는 보스 수입 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function BossProfitView({ scrollRef, ...props }: BossProfitViewProps): React.JSX.Element {
  const faq = useFaqSheet('profit')
  // 총 수익 금액 옆 표식. 입력 카드의 메소 표식과 같은 그림이다. 원 안에 넣지 않는다. 32x31 픽셀 아트라 원에 가두면 그
  // 원이 크기를 정하게 된다. 렌더 안에서 찾는다. 모듈 최상위에서 찾으면 그림 목록을 받기 전의 빈 값으로 굳는다.
  const mesoPouchIcon = appImage('meso_pouch')
  const { context, groups: characterGroups, isOnCurrentPeriod } = props
  const { tab, periodKey, loadedTab, loadedPeriodKey, now, dropsByRowKey, characterIssues, onRetryPeriod } = context
  const isPeriodLoading = props.state === 'loading'
  const listWidth = characterListWidth(useScreenLayout())
  const beside = listWidth !== undefined
  // 태블릿 왼쪽 목록에서 누른 캐릭터. 아직 안 눌렀으면 `null` 이다. 카드의 key 에 기간이 들어 있어 카드가 들면 기간을 옮길 때 잊는다.
  const [pickedOcid, setPickedOcid] = usePageState<string | null>(null)
  const periodLabel = formatBossProfitPeriodLabel(tab, periodKey, now)
  // 총 수익 내역 상자. 카드·보스 행과 같은 상자를 쓴다.
  const {
    ref: periodChipRef,
    isOpen: isPeriodPopoverOpen,
    anchor: periodAnchor,
    toggle: togglePeriodPopover,
    close: closePeriodPopover,
  } = useAnchoredPopover()

  // 총 수익과 그 내역. 아이템 몫은 카드 금액과 같은 원천이라 결정석과 정확히 갈리고, 결정석 합 안에 월간 보스 몫이 든다.
  const {
    totalMeso,
    revenueDrops: periodRevenueDrops,
    itemMeso: periodItemMeso,
    crystalMeso: crystalTotalMeso,
    monthlyCrystalMeso,
    valuableDrops: periodValuableDrops,
  } = periodSummaryFacts([...characterGroups], dropsByRowKey)

  // 표식은 현재 기간에서만 선다. 과거 기간의 카드는 전부 기록에서 생기고, 받아 둔 그 금액 위에 조회 불가를
  // 얹을 이유가 없다. 이 한 값이 금액 위 배지 · 금액 알약 · 월간 주차 줄 · 초상화 덮개 넷을 함께 정한다.
  const issueOf = (group: CharacterGroup) => (isOnCurrentPeriod ? characterIssues[group.ocid] : undefined)

  // key 에 탭·기간을 포함해 이동 시 카드를 remount 시킨다. 펼침 상태는 `CharacterAccordion` 로컬 state 라, key 가
  // 그대로면 인스턴스가 재사용돼 한 탭·기간에서 펼친 상태가 다른 탭·기간으로 그대로 이어진다.
  // 기간은 보고 있는 것이 아니라 **자료가 선** 것이다. 조회가 앞 기간 값을 들고 있는 동안
  // 다시 마운트하면 앞 기간 자료를 새 카드로 한 번 더 그려 고가 카드의 오로라가 두 번 뜬다.
  const cardKeyOf = (group: CharacterGroup) => `${loadedTab}-${loadedPeriodKey}-${group.ocid}-${group.ocid === props.openedOcid}`

  const characterCard = (group: CharacterGroup, pick?: { selected: boolean; onSelect: () => void }) => (
    <CharacterAccordion
      key={cardKeyOf(group)}
      group={group}
      issue={issueOf(group)}
      pick={pick}
      defaultExpanded={group.ocid === props.openedOcid}
      // 조회 불가 팝오버의 갈 길. 카드는 네비게이션을 모르고 화면이 내려준다.
      onOpenCharacterManage={props.onOpenCharacterManage}
    />
  )

  // 태블릿 오른쪽에 펼쳐 둘 캐릭터. 누른 캐릭터가 이 기간에 없으면 첫 카드다. 금액을 말할 수 없는 카드는 본문에 그릴 것이 없어 뺀다.
  const pickableGroups = beside
    ? characterGroups.filter((group) => !characterCardFacts(group, dropsByRowKey, { tab, issue: issueOf(group) }).cannotStateAmount)
    : []
  const pickedGroup = pickableGroups.find((group) => group.ocid === (pickedOcid ?? props.openedOcid)) ?? pickableGroups[0]

  const header = (
    // 헤더는 제목 줄 하나다. 주간/월간 · 기간 이동 · 총 수익 요약은 **이 화면에서 무엇을
    // 보는가**에 딸린 것이라 콘텐츠로 내려갔다.
    <PageHeader>
      {/* 제목과 주기 탭 둘이다. 아이템 가격 입력으로 가는 문은 오른쪽 아래에 떠 있는 원이고
          (`DropPriceFab`), `히스토리` 링크는 자리를 다시 정할 때까지 걷혀 있다. */}
      <PageHeaderTitleRow
        fetchedAt={props.fetchedAt}
        trailing={
          // 파티 인원 관리가 보스 수익과 바로 이어져 보스 관리로 가는 길이 세그먼트 **왼쪽**에 늘 선다.
          // **테두리를 두르지 않는다**(사용자 지정) - 곁에 선 알약이 이미 홈을 가진 덩이라, 그 옆에
          // 또 하나의 테두리가 서면 고르는 축이 둘로 읽힌다.
          <View className="flex-row items-center gap-1">
            <TutorialAnchor name="boss-profit-manage">
              <Button
                variant="text"
                size="sm"
                onPress={() => {
                  tapFeedback()
                  props.onOpenBossManage()
                }}
              >
                보스 관리
              </Button>
            </TutorialAnchor>
            <Segment
              size="lg" className="self-start"
              options={BOSS_PROFIT_TABS}
              selected={tab}
              onSelect={props.onSelectTab}
              labelOf={(value) => BOSS_PROFIT_TAB_LABELS[value]}
            />
          </View>
        }
      >
        <Text className="text-lg font-bold text-text">보스 수입</Text>
        <FaqButton sheet={faq} />
      </PageHeaderTitleRow>
    </PageHeader>
  )

  // 총 수입 카드의 조각 넷. 폰은 세 줄로 쌓고 태블릿은 금액 오른쪽에 칩을 세워 한 줄로 놓는다.
  const totalLabel = <Text className="text-11 font-bold text-text-muted">{periodLabel.primary} 총 수입</Text>
  const totalMark =
    periodValuableDrops.length > 0 ? <ValuableDropMark drops={periodValuableDrops} label="이 기간 고가 드롭" /> : null
  const totalAmount = (
    <View className="flex-row items-center gap-2.5">
      {/* 그림이 없으면 그 자리를 비운다. 비슷한 것으로 때우지 않는다. */}
      {mesoPouchIcon !== null && (
        <Image
          testID="boss-profit-total-icon"
          source={mesoPouchIcon}
          resizeMode="contain"
          className="h-7 w-7 shrink-0"
          aria-hidden
        />
      )}
      {/* 숫자와 단위 사이에 실제 공백 문자를 남긴다. 마진만으로 띄우면 스크린리더가 `N메소` 로 이어 읽는다. */}
      <Text className="text-2xl font-bold text-primary-ink" style={TABULAR_NUMS}>
        <AnimatedNumber identity={props.totalIdentity} value={totalMeso} />{' '}
        <Text className="text-xs font-normal text-text-muted">메소</Text>
      </Text>
    </View>
  )
  const totalChips = (
    <View className="flex-row items-center gap-1.5">
      {tab === 'weekly' ? (
        <CrystalSummaryChip weekKey={periodKey} groups={[...characterGroups]} monthlyByWorld={props.monthlyCrystals} mapleIds={props.mapleIds} />
      ) : (
        <CrystalSummaryChip variant="monthly" weekKey={null} groups={[...characterGroups]} mapleIds={props.mapleIds} />
      )}
      <Pressable
        ref={periodChipRef}
        role="button"
        aria-label="총 수입 자세히 보기"
        aria-expanded={isPeriodPopoverOpen}
        onPress={togglePeriodPopover}
        className="ml-auto h-[30px] shrink-0 flex-row items-center gap-0.5 rounded-[10px] bg-card-inset px-2.5"
      >
        <Text className="text-xs font-semibold text-text-muted">자세히</Text>
        <ChevronDownIcon className="h-3 w-3 shrink-0 text-text-muted" strokeWidth={2.5} aria-hidden />
      </Pressable>
    </View>
  )

  // 기간을 고르고 그 기간의 총 수익을 말하는 덩어리. 헤더가 아니라 콘텐츠의 첫 블록이다.
  const periodSection = (
    <View className="px-4">
      <PeriodStepper
        primary={periodLabel.primary}
        secondary={periodLabel.secondary}
        prev={{ label: '이전 기간', disabled: !props.canGoPrevious, onPress: props.onPrevious }}
        next={{ label: '다음 기간', disabled: !props.canGoNext, onPress: props.onNext }}
        jumpForward={{
          label: tab === 'weekly' ? '이번 주로 이동' : '이번 달로 이동',
          disabled: isOnCurrentPeriod,
          onPress: props.onCurrent,
        }}
      />

      {/* 아직 집계 안 된 날이 있으면 기록이 없어도 그린다(사용자 지정). 그때의 0 메소는 확정이 아니라 아직 덜 온
          것이라, 빈 상태로 갈아치우면 `없다` 로 읽힌다. */}
      {!isPeriodLoading && (characterGroups.length > 0 || props.pendingAggregation) && (
        beside ? (
          // 금액이 길면 칩이 아래 줄로 내려간다.
          <TutorialAnchor name="boss-profit-total" testID="boss-profit-summary" className="flex-row flex-wrap items-center justify-between gap-y-2 rounded-[14px] bg-surface px-4 py-3">
            <View className="gap-1">
              <View className="h-6 flex-row items-center gap-1.5">
                {totalLabel}
                {totalMark}
              </View>
              {totalAmount}
            </View>
            {totalChips}
          </TutorialAnchor>
        ) : (
          <TutorialAnchor name="boss-profit-total" testID="boss-profit-summary" className="gap-2 rounded-[14px] bg-surface p-3">
            <View className="h-6 flex-row items-center">
              {totalLabel}
              {totalMark !== null && <View className="ml-auto">{totalMark}</View>}
            </View>
            {totalAmount}
            {totalChips}
          </TutorialAnchor>
        )
      )}
    </View>
  )

  return (
    <BossProfitContextProvider value={context}>
      <View testID="screen-Profit" className="flex-1">
        <ScreenScroll
          ref={scrollRef}
          header={header}
          // 당김은 헤더 버튼과 같은 재조회를 부르고 색만 테마에서 넘긴다. 빈 상태는 이 가지에
          // 오지 않는다.
          onRefresh={props.onRefresh}
        >
          {props.banner}
          {periodSection}

          {/* 바닥 여백이 떠 있는 버튼의 몫이다. 버튼은 콘텐츠를 밀어내지 않아 여기서 갚지
              않으면 끝까지 내렸을 때 마지막 카드가 원 뒤로 들어간다. `pb-4` 를 안 쓰는 것은
              그 상수가 숨돌림 16 을 이미 품고 있어서다. 버튼이 안 서는 월간에서는 그 숨돌림만
              준다 - 84 를 그대로 주면 아무것도 없는 자리가 68px 빈다. */}
          <View
            testID="pull-content"
            className="gap-2 px-4"
            style={{ paddingBottom: tab === 'weekly' ? FAB_SPACE_PX : FAB_CONTENT_GAP_PX }}
          >
            {/* 점선 박스(빈 상태의 어법)와 비-브랜드 링을 쓰지 않고 셸 승계 카드를 쓴다. 백필이
                끝나면 같은 자리·같은 껍데기에 캐릭터 카드가 들어온다. */}
            {isPeriodLoading && (
              <LoadingState message={`${periodLabel.primary} 기록을 불러오고 있어요`} />
            )}

            {/* 확정된 빈 상태와 확인 자체를 못 함은 디자인을 공유하지 않는다. 어느 쪽인지는
                스토어가 계산한 `state` 가 답한다. 화면이 따로 판정하면 백필과 어긋난다.

                **조회 불가 고지는 여기 없다.** 기간 이동이 기록이 있는 기간으로만 착지하고,
                비-현재 기간의 행은 기록에서만 나오므로 이 자리는 그때 아예 안 그려진다. 남는
                경우는 달 경계 미리보기(아직 오지 않은 주)뿐이고, 거기서 조회 가능한 기간을
                지났다 는 거짓이다. 그 주에는 아직 안 잡은 것이 맞다. */}
            {!isPeriodLoading &&
              characterGroups.length === 0 &&
              !props.pendingAggregation &&
              (props.state === 'failed' ? (
                <ErrorState
                  title="이 기간을 불러오지 못했습니다"
                  description="네트워크 상태를 확인해주세요"
                  action={{ label: '다시 시도', onClick: onRetryPeriod }}
                />
              ) : props.awaitsCharacterNames ? (
                <EmptyState icon={ProfitIcon} title={MAINTENANCE_CHARACTER_TEXT} />
              ) : (
                <EmptyState
                  icon={ProfitIcon}
                  title="아직 처치한 보스가 없습니다"
                  description="보스를 처치하면 수입이 자동으로 집계됩니다"
                />
              ))}

            {!isPeriodLoading &&
              characterGroups.length > 0 &&
              (beside ? (
                <View className="flex-row items-start gap-3">
                  <View
                    testID="profit-character-list"
                    className="gap-2"
                    style={{ width: listWidth }}
                  >
                    {characterGroups.map((group) =>
                      characterCard(group, { selected: group === pickedGroup, onSelect: () => setPickedOcid(group.ocid) }),
                    )}
                  </View>
                  <View className="min-w-0 flex-1">
                    {pickedGroup !== undefined && (
                      <CharacterDetailCard key={cardKeyOf(pickedGroup)} group={pickedGroup} issue={issueOf(pickedGroup)} />
                    )}
                  </View>
                </View>
              ) : (
                characterGroups.map((group) => characterCard(group))
              ))}
          </View>
        </ScreenScroll>

        {props.fab}

        {/* 총 수익 내역. 카드·보스 행과 같은 상자다. 셸 바깥에 두는 것은 별도 네이티브
            윈도우라 트리 위치가 겹침에 영향을 주지 않기 때문이다. */}
        {isPeriodPopoverOpen && (
          <ItemRevenuePopover
            drops={periodRevenueDrops}
            limit={PERIOD_REVENUE_LIST_LIMIT}
            crystalMeso={crystalTotalMeso}
            monthlyCrystalMeso={monthlyCrystalMeso}
            itemMeso={periodItemMeso}
            anchor={periodAnchor}
            onClose={closePeriodPopover}
          />
        )}
      </View>
    </BossProfitContextProvider>
  )
}
