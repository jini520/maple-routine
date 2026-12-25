/**
 * 통계의 브라우저 판. 머리의 주간 · 월간 세그먼트, 기간 이동, 순수익 · 추이 · 캐릭터별 · 수입 내역 · 지출 내역 · 사냥 수입 · 보스별 수입 · 누적
 * 순수익 카드를 그린 멈춘 장면이다. 태블릿은 `statsCards` 가 정한 차례와 폭으로 한 줄에 카드를 여럿 놓는다
 *
 * 앱은 기록과 조각 장부를 기기 DB 에서 읽고 캐릭터 그림과 누적 시작 날짜를 기기에서 찾는다. 브라우저 판은 그 값을 장면 값(`StatsScene`)으로
 * 받는다. 기간 · 집계 · 글자를 세는 것은 앱과 같은 core 함수다. 그래프는 화면에 들어와 다 자란 모양이다
 */
import { Fragment, useLayoutEffect, useRef, useState } from 'react'

import { floorMonthKey, floorWeekStartKey, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { SETTLEMENT_BANNER_DETAIL_LEDGER } from '@maple-routine/core/features/settlement/banner-text'
import {
  categoryTotalsBetween,
  characterTotalsBetween,
  huntTotalsBetween,
  totalsBetween,
  type DaysByDate,
} from '@maple-routine/core/features/stats/aggregate'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import { formatBossProfitPeriodLabel, isLatestPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { monthKeyOf } from '@maple-routine/core/lib/calendar'
import type { FragmentMove } from '@maple-routine/core/lib/cashbook/fragment-ledger'
import { formatMesoNet, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { BossCycle } from '@maple-routine/core/types'

import { statsCards, type StatsCardId } from '../../../src/app/stats/stats-layout'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SettlementBanner } from '../SettlementBanner'
import { BossSection } from './BossSection'
import { CategoryPopover, CategorySection, POPOVER_ANCHOR_ATTRIBUTE } from './CategorySection'
import { CharacterSection } from './CharacterSection'
import { CumulativeSection } from './CumulativeSection'
import { HuntSection } from './HuntSection'
import { StatsSection } from './StatsSection'
import { StatsSkeleton } from './StatsSkeleton'
import { TrendSection } from './TrendSection'

/** 통계 장면 하나의 값. 앱이 기기 DB · 기기 저장에서 읽는 것을 장면이 준다 */
export interface StatsScene {
  readonly cycle: BossCycle
  /** 보는 기간. 주간은 그 주의 목요일(`YYYY-MM-DD`), 월간은 그 달(`YYYY-MM`)이다 */
  readonly periodKey: string
  /** 날짜별 기록. `null` 이면 아직 읽는 중이라 스켈레톤이 선다 */
  readonly days: DaysByDate | null
  /** 사냥 수입 카드의 보유 조각을 세는 조각 장부. `null` 이면 아직 읽는 중이다 */
  readonly moves: readonly (FragmentMove & { ocid: string })[] | null
  /** 캐릭터 줄의 키(`ocid:…`) → 전신 그림 주소. 없는 줄은 흰 실루엣이 선다 */
  readonly images: ReadonlyMap<string, string>
  /** 누적 순수익의 시작 날짜. `null` 이면 기록이 처음 있는 날부터다 */
  readonly cumulativeStart: string | null
  /** 추이에서 고른 막대의 기간 */
  readonly trendPick?: string
  /** 수입 내역에서 세부 팝오버를 연 조각의 key */
  readonly incomeDetail?: string
  /** 누적 순수익에서 고른 점의 기간 */
  readonly cumulativePick?: string
  /** 기록을 받지 못한 장면. 카드 대신 실패를 보인다 */
  readonly failed?: boolean
}

const CYCLES = ['weekly', 'monthly'] as const
const CYCLE_LABELS: Record<BossCycle, string> = { weekly: '주간', monthly: '월간' }

function noop(): void {}

/**
 * 연 조각 라벨의 자리. 화면 상자 왼쪽 위 끝에서 잰 앱 px 이다. 라벨의 크기가 바뀌거나 스크롤 셸이 굴러도 다시 잰다. 연 것이 없으면 `null` 이다
 * @returns 화면 상자를 받을 ref 와 앵커
 */
function useOpenedAnchor(opened: boolean): { root: React.RefObject<HTMLDivElement | null>; anchor: PopoverAnchorRect | null } {
  const root = useRef<HTMLDivElement | null>(null)
  const [anchor, setAnchor] = useState<PopoverAnchorRect | null>(null)
  useLayoutEffect(() => {
    const box = root.current
    const trigger = box?.querySelector<HTMLElement>(`[${POPOVER_ANCHOR_ATTRIBUTE}]`)
    if (!opened || box === null || box === undefined || trigger === null || trigger === undefined) return undefined
    const measure = (): void => {
      const outer = box.getBoundingClientRect()
      const inner = trigger.getBoundingClientRect()
      // 캔버스는 판을 키우고 줄여 그리므로, 화면에서 잰 값을 판의 배수로 나눠 앱의 px 로 돌린다
      const scale = box.offsetWidth === 0 ? 1 : outer.width / box.offsetWidth
      setAnchor({
        left: (inner.left - outer.left) / scale,
        top: (inner.top - outer.top) / scale,
        width: inner.width / scale,
        height: inner.height / scale,
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(trigger)
    // 장면이 스크롤 셸을 굴리는 것은 이 화면을 감싼 상자의 효과라 이 효과보다 늦다. 굴린 뒤의 자리로 다시 잰다
    box.addEventListener('scroll', measure, true)
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll', measure, true)
    }
  }, [opened])
  return { root, anchor }
}

export function StatsScreen(props: { readonly scene: StatsScene; readonly fetchedAt: string | null }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('stats')
  const layout = useDesignLayout()
  const tablet = isTabletLayout(layout)
  const now = new Date(useSceneNow())
  const todayDateKey = getCurrentKstDateKey(now)
  const todayMonthKey = monthKeyOf(todayDateKey)
  const { cycle, periodKey } = scene
  const loading = scene.days === null || scene.moves === null
  const days = scene.days ?? {}
  const moves = scene.moves ?? []
  const { root, anchor } = useOpenedAnchor(!loading && scene.incomeDetail !== undefined)

  const { current: currentRange, trend } = statsRanges(cycle, periodKey)
  const characters = characterTotalsBetween(days, currentRange)
  const incomeItems = categoryTotalsBetween(days, currentRange, 'income')
  const expenseItems = categoryTotalsBetween(days, currentRange, 'expense')
  const hunt = huntTotalsBetween(days, currentRange, moves)

  const current = totalsBetween(days, currentRange)
  const label = formatBossProfitPeriodLabel(cycle, periodKey, now)
  const isLatest = isLatestPeriod(cycle, periodKey, now)
  const isEarliest = cycle === 'weekly' ? periodKey <= floorWeekStartKey(todayMonthKey) : periodKey <= floorMonthKey(todayMonthKey)
  const unit = cycle === 'weekly' ? '주' : '달'

  const failure = (
    <ErrorState title="이 기간을 불러오지 못했습니다" description="네트워크 상태를 확인해주세요" action={{ label: '다시 시도', onClick: noop }} />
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
              {formatMesoNet(current.netMeso)} <Text className="text-xs font-normal text-text-muted">메소</Text>
            </Text>
          </View>
          <View className="shrink-0 items-end gap-1">
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-11 text-text-muted">수입</Text>
              <Text className="w-16 text-right text-xs font-semibold text-rise-ink" style={TABULAR_NUMS}>
                {formatMesoSigned(current.incomeMeso, '+')}
              </Text>
            </View>
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-11 text-text-muted">지출</Text>
              <Text className="w-16 text-right text-xs font-semibold text-fall-ink" style={TABULAR_NUMS}>
                {formatMesoSigned(current.expenseMeso, '−')}
              </Text>
            </View>
          </View>
        </View>
      </StatsSection>
    ),
    trend: <TrendSection days={days} cycle={cycle} trend={trend} pickedPeriodKey={scene.trendPick} />,
    characters: <CharacterSection rows={characters} images={scene.images} />,
    income: <CategorySection title="수입 내역" side="income" items={incomeItems} openKey={scene.incomeDetail} />,
    expense: <CategorySection title="지출 내역" side="expense" items={expenseItems} />,
    hunt: <HuntSection totals={hunt} />,
    bosses: <BossSection days={days} range={currentRange} />,
    cumulative: (
      <CumulativeSection
        days={days}
        cycle={cycle}
        periodKey={periodKey}
        startDateKey={scene.cumulativeStart}
        earliest={historyFloorDateKey(todayDateKey)}
        latest={todayDateKey}
        onChangeStart={noop}
        pickedPeriodKey={scene.cumulativePick}
      />
    ),
  }

  return (
    <div ref={root} data-testid="screen-Stats" className="rn-view flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={props.fetchedAt}
              trailing={<Segment size="lg" className="self-start" options={CYCLES} selected={cycle} onSelect={noop} labelOf={(value) => CYCLE_LABELS[value]} />}
            >
              <Text className="text-lg font-bold text-text">통계</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {/* 결산 줄은 전폭이라 아래 `px-4` 래퍼 밖이다. 가계부와 같은 말을 한다. 통계도 처치 날짜가 있는 기록만 세어서다. */}
        <SettlementBanner testID="stats-settlement-banner" detail={SETTLEMENT_BANNER_DETAIL_LEDGER} />
        <View testID="stats-content" className={tablet ? 'flex-row flex-wrap gap-2 px-4 pb-4' : 'gap-2 px-4 pb-4'}>
          <PeriodStepper
            testID="stats-period-nav"
            labelTestID="stats-period-label"
            primary={label.primary}
            secondary={label.secondary}
            prev={{ label: `이전 ${unit}`, disabled: isEarliest, onPress: noop }}
            next={{ label: `다음 ${unit}`, disabled: isLatest, onPress: noop }}
            jumpForward={{ label: cycle === 'weekly' ? '이번 주로 이동' : '이번 달로 이동', disabled: isLatest, onPress: noop }}
          />

          {scene.failed === true ? (
            tablet ? (
              // 줄을 나누는 상자라 폭을 주지 않으면 기간 줄 오른쪽에 붙어 선다
              <View testID="stats-failed" style={{ width: layout.bodyWidthPx }}>
                {failure}
              </View>
            ) : (
              failure
            )
          ) : loading ? (
            <StatsSkeleton />
          ) : (
            statsCards(layout).map(({ id, widthPx }) =>
              tablet ? (
                <View key={id} style={{ width: widthPx }}>
                  {cards[id]}
                </View>
              ) : (
                <Fragment key={id}>{cards[id]}</Fragment>
              ),
            )
          )}
        </View>
      </ScreenScroll>

      {!loading && scene.incomeDetail !== undefined && (
        <CategoryPopover side="income" items={incomeItems} openKey={scene.incomeDetail} anchor={anchor} />
      )}
    </div>
  )
}
