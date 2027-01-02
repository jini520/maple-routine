/**
 * 누적 순수익 섹션. 시작 날짜부터 고른 기간까지 순수익을 더해 큰 숫자와 선으로 그린다. 시작 날짜는 큰 숫자 줄 오른쪽의
 * 알약을 눌러 달력에서 고르고, 고르지 않으면 기록이 처음 있는 날부터다. 기간을 누르면 그 기간까지의 누적을 말풍선으로
 * 띄우고, 다시 누르면 닫는다. 처음에는 말풍선이 없다.
 *
 * 말풍선은 빈칸 없이 점 옆에 띄운다. 차트가 낮아 점 위에 띄울 자리가 거의 없고, 많이 누르는 끝 점 위는 늘 차트 밖이다.
 */
import { memo, useState } from 'react'
import { vars } from 'nativewind'
import { Pressable, View, type LayoutChangeEvent } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import Svg, { Circle, ClipPath, Defs, Line, Path, Rect } from 'react-native-svg'

import { Text } from '../../components/atoms'
import { DateSelect } from '../../components/molecules/DateSelect/DateSelect'
import { CalendarPopover } from '../../components/organisms/CalendarPopover/CalendarPopover'
import { useAnchoredPopover } from '../../hooks/useAnchoredPopover'
import { usePageState } from '@maple-routine/core/features/page-visit/page-state'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { monthKeyOf } from '@maple-routine/core/lib/calendar'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { buildPopoverScopeVariables } from '../../theme/theme-vars'
import { PopoverCaret } from '../../components/molecules/Popover/Popover'
import { cumulativeNet, totalsSeries, type DaysByDate } from '@maple-routine/core/features/stats/aggregate'
import { cumulativeRanges } from '@maple-routine/core/features/stats/periods'
import { formatMesoNet } from '@maple-routine/core/lib/cashbook/meso-compact'
import { pointBubbleAt } from '@maple-routine/core/lib/stats/chart-bubble'
import { statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'
import { useThemeAppearance } from '../../theme/context'
import type { BossCycle } from '@maple-routine/core/types'
import { useRevealProgress } from './reveal'
import { StatsSection } from './StatsSection'

/**
 * 그래프를 왼쪽부터 드러내는 상자. `ClipPath` 안 도형을 움직이면 안드로이드에서 안 보인다. react-native-svg 가
 * 클립 안 도형이 바뀌어도 다시 그리지 않아 첫 프레임의 폭 0 에 굳는다. 그래서 그래프 밖의 뷰 폭을 움직인다.
 */
const AnimatedBox = Animated.createAnimatedComponent(View)

/** 고른 점의 반지름 */
const POINT_RADIUS = 4
const CHART_HEIGHT = 96
const TOP_PAD = 8
const BOTTOM_PAD = 8

export const CumulativeSection = memo(function CumulativeSection(props: {
  days: DaysByDate
  cycle: BossCycle
  periodKey: string
  /** 더하기 시작하는 날. `null` 이면 기록이 처음 있는 날부터다 */
  startDateKey: string | null
  /** 달력에서 고를 수 있는 첫날 · 끝날 */
  earliest: string
  latest: string
  /** 고른 시작 날짜의 저장. 서버가 받지 않으면 던진다 */
  onChangeStart: (next: string) => void | Promise<void>
  /** 화면에 들어왔나. 들어오는 순간 선이 왼쪽부터 그려진다 */
  revealed?: boolean
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const progress = useRevealProgress(props.revealed ?? true, `${props.periodKey}|${props.startDateKey ?? ''}`)
  const [width, setWidth] = useState(312)
  const [bubbleSize, setBubbleSize] = useState<{ width: number; height: number } | null>(null)
  /** 고른 점. 어느 기간 · 시작 날짜에서 골랐는지 함께 들어, 그것이 바뀌면 고름이 풀린다 */
  const [picked, setPicked] = usePageState<{ scope: string; index: number } | null>(null)

  const firstRecordDateKey = Object.keys(props.days).sort()[0] ?? null
  const ranges = cumulativeRanges(props.cycle, props.periodKey, props.startDateKey ?? firstRecordDateKey)
  const points = cumulativeNet(totalsSeries(props.days, ranges))
  const scope = `${props.periodKey}|${ranges[0].from}`
  const selected = picked !== null && picked.scope === scope && picked.index < points.length ? picked.index : null
  const togglePoint = (index: number): void => setPicked(selected === index ? null : { scope, index })
  const total = points[points.length - 1]
  const start = ranges[0].from
  const { ref: startRef, isOpen, anchor, toggle, close } = useAnchoredPopover()
  const [calendarMonth, setCalendarMonth] = usePageState(monthKeyOf(start))
  const [saving, setSaving] = usePageState(false)
  const { onChangeStart } = props

  async function confirmStart(next: string): Promise<void> {
    setSaving(true)
    try {
      await onChangeStart(next)
    } catch (error) {
      // 서버가 받지 않았다. 문구는 저장 쪽이 띄웠고 달력을 연 채로 둔다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라
      // 닫는다.
      if (!isSaveRejected(error)) {
        setSaving(false)
        return
      }
    }
    setSaving(false)
    close()
  }

  const low = Math.min(0, ...points)
  const high = Math.max(0, ...points, 1)
  const plotHeight = CHART_HEIGHT - TOP_PAD - BOTTOM_PAD
  const x = (index: number): number => (points.length === 1 ? width / 2 : (index / (points.length - 1)) * width)
  const y = (value: number): number => TOP_PAD + plotHeight - ((value - low) / (high - low)) * plotHeight
  const line = points.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z`
  const zeroY = y(0)
  const pointColor = selected !== null && points[selected] < 0 ? definition.fallInk : definition.riseInk
  const pointX = x(selected ?? 0)
  const bubble = pointBubbleAt({
    chartWidth: width,
    chartHeight: CHART_HEIGHT,
    anchorLeft: pointX - POINT_RADIUS,
    anchorRight: pointX + POINT_RADIUS,
    anchorY: y(selected === null ? 0 : points[selected]),
    size: bubbleSize ?? { width: 0, height: 0 },
  })
  const revealStyle = useAnimatedStyle(() => ({ width: width * progress.value }))

  return (
    <StatsSection title="누적 순수익" testID="stats-cumulative">
      <View testID="stats-cumulative-total-row" className="flex-row items-center justify-between gap-2">
        <Text testID="stats-cumulative-total" className={`text-2xl font-bold ${total >= 0 ? 'text-rise-ink' : 'text-fall-ink'}`} style={TABULAR_NUMS}>
          {formatMesoNet(total)}{' '}
          <Text className="text-xs font-normal text-text-muted">메소</Text>
        </Text>
        <View className="flex-row items-center gap-2">
          <DateSelect
            ref={startRef}
            dateKey={start}
            label="누적 시작 날짜"
            testID="stats-cumulative-start"
            onPress={() => {
              // 달력은 늘 지금 시작 날짜가 든 달로 열린다.
              setCalendarMonth(monthKeyOf(start))
              toggle()
            }}
          />
          <Text className="text-11 text-text-muted">부터</Text>
        </View>
      </View>
      {isOpen && (
        <CalendarPopover
          selected={start}
          min={props.earliest}
          max={props.latest}
          monthKey={calendarMonth}
          anchor={anchor}
          onChangeMonth={setCalendarMonth}
          busy={saving}
          onConfirm={(next) => void confirmStart(next)}
          // 저장을 기다리는 동안은 닫지 않는다. 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
          onClose={() => {
            if (!saving) close()
          }}
        />
      )}

      <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}>
        <AnimatedBox style={[{ height: CHART_HEIGHT, overflow: 'hidden' }, revealStyle]}>
        <Svg width={width} height={CHART_HEIGHT}>
          {/* 0 선을 경계로 같은 선을 두 번 그려 자른다. 위는 수익 색, 아래(누적이 음수인 구간)는 지출 색이다 */}
          <Defs>
            <ClipPath id="stats-cumulative-above">
              <Rect x={0} y={0} width={width} height={zeroY} />
            </ClipPath>
            <ClipPath id="stats-cumulative-below">
              <Rect x={0} y={zeroY} width={width} height={CHART_HEIGHT - zeroY} />
            </ClipPath>
          </Defs>
          <Line x1={0} x2={width} y1={zeroY} y2={zeroY} stroke={definition.border} strokeWidth={1} />
          <Path d={area} fill={definition.riseInk} fillOpacity={0.1} clipPath="url(#stats-cumulative-above)" />
          <Path d={area} fill={definition.fallInk} fillOpacity={0.1} clipPath="url(#stats-cumulative-below)" />
          <Path
            testID="stats-cumulative-line-above"
            d={line}
            fill="none"
            stroke={definition.riseInk}
            strokeWidth={2}
            strokeLinejoin="round"
            clipPath="url(#stats-cumulative-above)"
          />
          <Path
            testID="stats-cumulative-line-below"
            d={line}
            fill="none"
            stroke={definition.fallInk}
            strokeWidth={2}
            strokeLinejoin="round"
            clipPath="url(#stats-cumulative-below)"
          />
          {selected !== null && (
            <>
              <Line x1={x(selected)} x2={x(selected)} y1={TOP_PAD} y2={y(0)} stroke={definition.textDisabled} strokeDasharray="2 3" />
              <Circle cx={x(selected)} cy={y(points[selected])} r={POINT_RADIUS} fill={definition.surface} stroke={pointColor} strokeWidth={2} />
            </>
          )}
        </Svg>
        </AnimatedBox>

        <View className="absolute inset-0 flex-row">
          {ranges.map((range, index) => (
            <Pressable
              key={range.periodKey}
              role="button"
              aria-label={`${statsPeriodTitle(props.cycle, range.periodKey)}까지 보기`}
              onPress={() => togglePoint(index)}
              className="flex-1"
            />
          ))}
        </View>

        {selected !== null && (
          <View
            testID="stats-cumulative-bubble"
            pointerEvents="none"
            // 팝오버와 같은 면이다. 테두리 없이 그림자로 뜨고, 다크에서는 한 단 더 올린다.
            className="absolute rounded-[10px] bg-surface px-2 py-1 shadow-lg"
            style={[
              vars(buildPopoverScopeVariables(definition)),
              // 크기를 재기 전에는 안 보이게 그린다. 크기를 알아야 점 옆에 맞출 수 있다.
              { left: bubble.left, top: bubble.top, opacity: bubbleSize === null ? 0 : undefined },
            ]}
            onLayout={(event: LayoutChangeEvent) => {
              const { width: measuredWidth, height } = event.nativeEvent.layout
              setBubbleSize({ width: measuredWidth, height })
            }}
          >
            <PopoverCaret testID="stats-cumulative-bubble-caret" {...bubble.caret} />
            <Text testID="stats-cumulative-bubble-title" className="text-10 text-text-muted">
              {`${statsPeriodTitle(props.cycle, ranges[selected].periodKey)}까지`}
            </Text>
            <Text
              testID="stats-cumulative-bubble-value"
              className={`text-10 font-bold ${points[selected] >= 0 ? 'text-rise-ink' : 'text-fall-ink'}`}
              style={TABULAR_NUMS}
            >
              {formatMesoNet(points[selected])}
            </Text>
          </View>
        )}
      </View>
    </StatsSection>
  )
})
