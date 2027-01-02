/**
 * 통계. 수익·지출 그룹의 셋째 하위이고, 보스 수익과 가계부의 기록을 기간 단위로 모아 읽기만 한다.
 * 폰은 카드를 한 줄씩 쌓고, 태블릿은 `statsCards` 가 정한 차례와 폭으로 한 줄에 여럿 놓는다.
 *
 * @see docs/features/stats.md
 */
import { Fragment, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'

import { Text } from '../../components/atoms'
import { ErrorState } from '../../components/molecules/ErrorState/ErrorState'
import { PeriodStepper } from '../../components/molecules/PeriodStepper/PeriodStepper'
import { Segment } from '../../components/molecules/Segment/Segment'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { usePageLeave, usePageState, usePageVisit } from '@maple-routine/core/features/page-visit/page-state'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import {
  apiWindowRange,
  historyFloorDateKey,
  startWeekFloorDateKey,
  startWeekFloorMonthKey,
  startWeekFloorWeekKey,
} from '@maple-routine/core/features/cashbook/range'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import { useLedgerRecords } from '@maple-routine/core/features/ledger/useLedgerRecords'
import { SETTLEMENT_BANNER_DETAIL_LEDGER } from '@maple-routine/core/features/settlement/banner-text'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import {
  categoryTotalsBetween,
  characterTotalsBetween,
  huntTotalsBetween,
  totalsBetween,
  type DaysByDate,
} from '@maple-routine/core/features/stats/aggregate'
import { useFragmentMoves } from '@maple-routine/core/features/stats/fragment-query'
import { loadCumulativeStart, loadStatsImages, saveCumulativeStart } from '@maple-routine/core/features/stats/load'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import {
  formatBossProfitPeriodLabel,
  getAdjacentPeriodKey,
  getCurrentBossProfitPeriod,
  isLatestPeriod,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import { monthKeyOf } from '@maple-routine/core/lib/calendar'
import { formatMesoNet, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { weeksBetween } from '@maple-routine/core/lib/record-scope'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { AMOUNT_COLUMN_MAX_SCALE } from '@maple-routine/core/lib/text-size'
import type { BossCycle } from '@maple-routine/core/types'
import { SettlementBanner } from '../SettlementBanner'
import { BossSection } from './BossSection'
import { CategorySection } from './CategorySection'
import { CharacterSection } from './CharacterSection'
import { CumulativeSection } from './CumulativeSection'
import { HuntSection } from './HuntSection'
import { sectionsToReveal } from './reveal'
import { statsCards, type StatsCardId } from './stats-layout'
import { StatsSection } from './StatsSection'
import { StatsSkeleton } from './StatsSkeleton'
import { TrendSection } from './TrendSection'

const CYCLES = ['weekly', 'monthly'] as const
const CYCLE_LABELS: Record<BossCycle, string> = { weekly: '주간', monthly: '월간' }
const NO_DAYS: DaysByDate = {}
const NO_MOVES: readonly never[] = []
const NO_IMAGES: ReadonlyMap<string, string> = new Map()
/** 화면에 들어오는 순간 그래프가 자라는 카드 */
const REVEALED_CARDS: ReadonlySet<StatsCardId> = new Set(['trend', 'characters', 'income', 'expense', 'cumulative'])

export function StatsScreen(): React.JSX.Element {
  const faq = useFaqSheet('stats')
  const now = new Date()
  const todayDateKey = getCurrentKstDateKey(now)
  const todayMonthKey = monthKeyOf(todayDateKey)
  const ledger = useLedgerData()
  const fetchedAt = useRealtimeFetchedAt()
  // 기록 시작일이 든 리셋 주의 목요일이 보이는 가장 이른 날이다. 그 앞의 보스 기록은 숨어서 보일 것이 없다.
  const dataStartDate = useDataStartDateStore((state) => state.startDateKey)
  const earliestDateKey = startWeekFloorDateKey(todayDateKey, dataStartDate)

  const [cycle, setCycle] = usePageState<BossCycle>('weekly')
  const [periodKey, setPeriodKey] = usePageState(() => getCurrentBossProfitPeriod('weekly', new Date()).periodKey)
  // 앱이 조회할 수 있는 가장 이른 날부터 오늘까지 한 범위다. 누적 카드가 처음부터 더하므로 그 범위가 나머지 카드의
  // 범위를 다 덮는다. `null` 은 아직 한 번도 못 읽었다는 뜻이다. 빈 기록(`{}`)과 갈라야 스켈레톤을 세울 수 있다.
  // 기록 표의 판이 오르면 이 쿼리가 무효화되어 다시 읽는다. 가계부 시트의 쓰기도 그 길로 온다.
  const { days: loadedDays } = useLedgerDays({ from: historyFloorDateKey(todayDateKey), to: todayDateKey })
  const days = loadedDays ?? NO_DAYS
  // 사냥 수입 카드의 보유 조각을 세는 장부. 읽기 전에 0 으로 그리면 조각이 없다는 말로 읽혀 스켈레톤을 둔다.
  const loadedMoves = useFragmentMoves()
  const moves = loadedMoves ?? NO_MOVES
  // 아직 안 받은 지난 날을 받는 동안(`filling`)은 값이 모자라다. `collecting` 은 받아 둔 달로 옮겨도
  // 켜지는데 그때 값은 이미 맞아서, 그것으로 막으면 값이 섰다가 스켈레톤이 덮는다.
  // 새로 로그인한 기기는 누적 카드가 더하는 기간의 기록을 여기서 모두 받는다.
  const records = useLedgerRecords({ weeks: weeksBetween(earliestDateKey, todayDateKey), whole: ['cashbook'] })
  const loadingNow = loadedDays === null || loadedMoves === null || ledger.status === 'filling' || records.state === 'loading'
  // 스켈레톤을 걷는 쪽만 미룬다. 내용 카드를 그리는 렌더는 무거워서, 미루지 않으면 그동안 누른 탭이 그 렌더가 끝날 때까지 기다린다.
  // 스켈레톤을 세우는 쪽까지 미루면 모자란 값이 `0 메소` 로 보인다.
  const deferredLoading = useDeferredValue(loadingNow)
  const loading = loadingNow || deferredLoading
  const visit = usePageVisit()
  const [images, setImages] = useState<ReadonlyMap<string, string>>(NO_IMAGES)
  // 누적 순수익의 시작 날짜. 기기에 기억해 다음에 열어도 같은 날부터 더한다.
  const [cumulativeStart, setCumulativeStart] = useState<string | null>(null)
  useEffect(() => {
    void loadCumulativeStart().then(setCumulativeStart)
  }, [visit])
  // 서버가 받은 뒤에 바꾼다. 먼저 바꾸면 받지 않았을 때 카드는 새 날짜부터 더하는데 다음에 열면 옛 날짜로 돌아간다.
  const changeCumulativeStart = useCallback(async (next: string) => {
    await saveCumulativeStart(next)
    setCumulativeStart(next)
  }, [])

  const ranges = useMemo(() => statsRanges(cycle, periodKey), [cycle, periodKey])

  /**
   * `LedgerDataProvider` 에 알리는 범위는 가계부와 같은 함수에서 나온다. 보는 달(주간은 목요일이 든 달)의 앞뒤 두 달에
   * 그 달까지의 여섯 달을 더한 범위다. 같은 범위면 회차를 다시 열지 않아서, 같은 달 안의 주 이동과 가계부 왕복은 조용하다.
   */
  const viewMonthKey = cycle === 'weekly' ? monthKeyOf(periodKey) : periodKey
  const { requestDateRange } = ledger
  useEffect(() => {
    requestDateRange(apiWindowRange(viewMonthKey, todayDateKey))
  }, [requestDateRange, viewMonthKey, todayDateKey])

  const { current: currentRange, trend } = ranges
  const characters = useMemo(() => characterTotalsBetween(days, currentRange), [days, currentRange])
  const incomeItems = useMemo(() => categoryTotalsBetween(days, currentRange, 'income'), [days, currentRange])
  const expenseItems = useMemo(() => categoryTotalsBetween(days, currentRange, 'expense'), [days, currentRange])
  const hunt = useMemo(() => huntTotalsBetween(days, currentRange, moves), [days, currentRange, moves])
  // 캐릭터 줄은 메모돼 있어 기간이나 읽은 값이 바뀔 때와 페이지를 떠났을 때만 그림을 다시 찾는다.
  useEffect(() => {
    let alive = true
    void loadStatsImages(characters).then((loaded) => {
      if (alive) setImages(loaded)
    })
    return () => {
      alive = false
    }
  }, [characters, visit])

  /**
   * 그래프가 화면에 들어오는 순간. 섹션마다 스크롤 내용 안의 윗변을 기억해 두고, 스크롤과 레이아웃 때
   * 화면 아래 끝을 넘어 들어온 섹션을 한 번씩 보임으로 바꾼다. 보이면 그 섹션의 그래프가 자란다.
   */
  const layout = useScreenLayout()
  const tablet = isTabletLayout(layout)
  const viewportHeight = layout.windowHeightPx
  const [revealed, setRevealed] = usePageState<ReadonlySet<string>>(() => new Set())
  const contentTop = useRef(0)
  const sectionTops = useRef(new Map<string, number>())
  const scrollY = useRef(0)
  const revealVisible = useCallback(() => {
    setRevealed((before) => {
      // 레이아웃은 자식이 먼저 알린다. 섹션 위치는 목록 안의 값으로 두고 목록의 윗변은 판정할 때 더한다.
      const tops = new Map([...sectionTops.current].map(([id, top]) => [id, contentTop.current + top]))
      const next = sectionsToReveal(tops, scrollY.current, viewportHeight, before)
      return next.length === 0 ? before : new Set([...before, ...next])
    })
  }, [viewportHeight, setRevealed])
  // 그리는 자리가 그대로면 레이아웃을 다시 알리지 않는다. 떠날 때 비운 보임을 여기서 다시 잰다.
  usePageLeave(() => {
    scrollY.current = 0
    revealVisible()
  })
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = event.nativeEvent.contentOffset.y
      revealVisible()
    },
    [revealVisible],
  )
  const onSectionLayout = useCallback(
    (id: string) => (event: LayoutChangeEvent) => {
      sectionTops.current.set(id, event.nativeEvent.layout.y)
      revealVisible()
    },
    [revealVisible],
  )

  const current = totalsBetween(days, ranges.current)
  const replayKey = `${cycle}-${periodKey}`
  const label = formatBossProfitPeriodLabel(cycle, periodKey, now)
  const isLatest = isLatestPeriod(cycle, periodKey, now)
  const isEarliest =
    cycle === 'weekly'
      ? periodKey <= startWeekFloorWeekKey(todayMonthKey, dataStartDate)
      : periodKey <= startWeekFloorMonthKey(todayMonthKey, dataStartDate)
  const unit = cycle === 'weekly' ? '주' : '달'

  function selectCycle(next: BossCycle): void {
    setCycle(next)
    setPeriodKey(getCurrentBossProfitPeriod(next, now).periodKey)
  }

  const failure = (
    <ErrorState
      title="이 기간을 불러오지 못했습니다"
      description="네트워크 상태를 확인해주세요"
      action={{ label: '다시 시도', onClick: records.retry }}
    />
  )
  const cards: Record<StatsCardId, React.JSX.Element> = {
    summary: (
      <StatsSection title="순수익" testID="stats-summary">
        <View className="flex-row items-end justify-between gap-3">
          <View className="shrink">
            <Text
              testID="stats-summary-net"
              numberOfLines={1}
              className={`text-2xl font-bold ${current.netMeso > 0 ? 'text-rise-ink' : current.netMeso < 0 ? 'text-fall-ink' : 'text-text'}`}
              style={TABULAR_NUMS}
            >
              {formatMesoNet(current.netMeso)}{' '}
              <Text className="text-xs font-normal text-text-muted">메소</Text>
            </Text>
          </View>
          <View className="shrink-0 items-end gap-1">
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-11 text-text-muted">수입</Text>
              <Text className="w-16 text-right text-xs font-semibold text-rise-ink" style={TABULAR_NUMS} maxScale={AMOUNT_COLUMN_MAX_SCALE}>
                {formatMesoSigned(current.incomeMeso, '+')}
              </Text>
            </View>
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-11 text-text-muted">지출</Text>
              <Text className="w-16 text-right text-xs font-semibold text-fall-ink" style={TABULAR_NUMS} maxScale={AMOUNT_COLUMN_MAX_SCALE}>
                {formatMesoSigned(current.expenseMeso, '−')}
              </Text>
            </View>
          </View>
        </View>
      </StatsSection>
    ),
    trend: <TrendSection days={days} cycle={cycle} trend={trend} revealed={revealed.has('trend')} />,
    characters: <CharacterSection rows={characters} images={images} revealed={revealed.has('characters')} replayKey={replayKey} />,
    income: (
      <CategorySection
        title="수입 내역"
        side="income"
        items={incomeItems}
        revealed={revealed.has('income')}
        replayKey={replayKey}
      />
    ),
    expense: (
      <CategorySection
        title="지출 내역"
        side="expense"
        items={expenseItems}
        revealed={revealed.has('expense')}
        replayKey={replayKey}
      />
    ),
    hunt: <HuntSection totals={hunt} />,
    bosses: <BossSection days={days} range={currentRange} />,
    cumulative: (
      <CumulativeSection
        days={days}
        cycle={cycle}
        periodKey={periodKey}
        // 기억한 날이 보이는 가장 이른 날보다 이르면 그 날부터 보인다. 기억한 값은 그대로 두어 시작일을 앞당기면 돌아온다.
        startDateKey={cumulativeStart !== null && cumulativeStart < earliestDateKey ? earliestDateKey : cumulativeStart}
        earliest={earliestDateKey}
        latest={todayDateKey}
        onChangeStart={changeCumulativeStart}
        revealed={revealed.has('cumulative')}
      />
    ),
  }

  return (
    <View testID="screen-Stats" className="flex-1">
      <ScreenScroll
        onRefresh={() => ledger.reload(['live', 'window', 'enhancement'])}
        onScroll={onScroll}
        header={
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={fetchedAt}
              trailing={
                <Segment
                  size="lg" className="self-start"
                  options={CYCLES}
                  selected={cycle}
                  onSelect={selectCycle}
                  labelOf={(value) => CYCLE_LABELS[value]}
                />
              }
            >
              <Text className="text-lg font-bold text-text">통계</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {/* 결산 줄은 전폭이라 아래 `px-4` 래퍼 밖이다. 가계부와 같은 말을 한다. 통계도 처치 날짜가 있는
            기록만 세어서다. */}
        <SettlementBanner testID="stats-settlement-banner" detail={SETTLEMENT_BANNER_DETAIL_LEDGER} />
        <View
          testID="stats-content"
          className={tablet ? 'flex-row flex-wrap gap-2 px-4 pb-4' : 'gap-2 px-4 pb-4'}
          onLayout={(event: LayoutChangeEvent) => {
            contentTop.current = event.nativeEvent.layout.y
            revealVisible()
          }}
        >
          <PeriodStepper
            testID="stats-period-nav"
            labelTestID="stats-period-label"
            primary={label.primary}
            secondary={label.secondary}
            prev={{
              label: `이전 ${unit}`,
              disabled: isEarliest,
              onPress: () => setPeriodKey(getAdjacentPeriodKey(cycle, periodKey, 'prev')),
            }}
            next={{
              label: `다음 ${unit}`,
              disabled: isLatest,
              onPress: () => setPeriodKey(getAdjacentPeriodKey(cycle, periodKey, 'next')),
            }}
            jumpForward={{
              label: cycle === 'weekly' ? '이번 주로 이동' : '이번 달로 이동',
              disabled: isLatest,
              onPress: () => setPeriodKey(getCurrentBossProfitPeriod(cycle, now).periodKey),
            }}
          />

          {records.state === 'failed' ? (
            tablet ? (
              // 줄을 나누는 상자라 폭을 주지 않으면 기간 줄 오른쪽에 붙어 선다.
              <View testID="stats-failed" style={{ width: layout.bodyWidthPx }}>
                {failure}
              </View>
            ) : (
              failure
            )
          ) : loading ? (
            <StatsSkeleton />
          ) : (
            statsCards(layout).map(({ id, widthPx }) => {
              const reveals = REVEALED_CARDS.has(id)
              // 자라는 그래프가 없는 카드는 위치를 잴 일이 없어 폰에서는 상자를 두지 않는다.
              if (!tablet && !reveals) return <Fragment key={id}>{cards[id]}</Fragment>
              return (
                <View
                  key={id}
                  testID={`stats-card-${id}`}
                  style={{ width: widthPx }}
                  onLayout={reveals ? onSectionLayout(id) : undefined}
                >
                  {cards[id]}
                </View>
              )
            })
          )}
        </View>
      </ScreenScroll>
    </View>
  )
}
