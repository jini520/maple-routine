/**
 * 추이 섹션의 브라우저 판. 고른 기간까지 주간 8주 · 월간 6개월의 순수익 또는 수익 · 지출 한쪽을 막대로 그린다. 구간 평균은 카드 제목 옆에
 * 적는다. 막대를 누르면 그 막대만 진해지고 값이 말풍선으로 뜬다.
 *
 * 앱의 막대는 화면에 들어오면 0 선에서 자라고, 브라우저 판은 다 자란 모양이다. 처음 고른 막대는 장면이 `pickedPeriodKey` 로 준다
 */
import { useState, type ComponentProps, type CSSProperties } from 'react'

import { totalsSeries } from '@maple-routine/core/features/stats/aggregate'
import { STATS_VALUE_MODES, statsValueOf, type StatsValueMode } from '@maple-routine/core/features/stats/character-bars'
import { formatMesoCompact, formatMesoNet } from '@maple-routine/core/lib/cashbook/meso-compact'
import { trendBubbleAt, type ChartBubbleCaret } from '@maple-routine/core/lib/stats/chart-bubble'
import { statsAxisLines, statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'
import { trendScale } from '@maple-routine/core/lib/stats/trend-scale'

import { trendChartHeight } from '../../../src/app/stats/stats-layout'
import type { TrendSection as AppTrendSection } from '../../../src/app/stats/TrendSection'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { buildPopoverScopeVariables } from '../../../src/theme/theme-vars'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { PopoverCaret } from '../../parts/molecules/Popover'
import { Segment } from '../../parts/molecules/Segment'
import { useThemeAppearance } from '../../theme'
import { StatsSection, useBoxSize } from './StatsSection'

const AXIS_LEFT = 46
/** 축 글자 두 줄(`10월` · `1주차`) 자리 */
const AXIS_BOTTOM = 32
const AXIS_LINE = 12
const TOP_PAD = 8
/** 앱이 폭을 재기 전에 쓰는 폭 */
const INITIAL_WIDTH = 312
/** 축 글자의 글꼴. 앱의 SVG 글자 자리에 화면 글자와 같은 글꼴을 준다 */
const SVG_FONT: CSSProperties = { fontFamily: 'var(--font-sans)' }

/**
 * 차트 위에 뜨는 말풍선. 팝오버와 같은 면이고 테두리 없이 그림자로 뜬다. 추이와 누적 순수익이 함께 쓰는 모양
 * @example <ChartBubble testID="stats-trend-bubble" title="11월 2주차" value="순수익 +2,393억" fall={false} sub="수입 2,513억 · 지출 120억" caret={caret} left={120} top={20} />
 */
export function ChartBubble({
  measureRef,
  ...props
}: {
  readonly testID: string
  readonly title: string
  readonly value: string
  /** 값을 지출 색으로 칠하나 */
  readonly fall: boolean
  readonly sub?: string
  readonly caret: ChartBubbleCaret
  readonly left: number
  readonly top: number
  /** 크기를 재기 전이라 보이지 않게 그리나 */
  readonly hidden?: boolean
  /** 크기를 잴 상자를 받는 함수. 캔버스의 React 18 은 함수 부품에 `ref` 를 넘기지 않아 이름이 다르다 */
  readonly measureRef?: (node: HTMLDivElement | null) => void
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <div
      ref={measureRef}
      data-testid={props.testID}
      className="rn-view absolute rounded-[10px] bg-surface px-2 py-1 shadow-lg"
      style={{
        ...(buildPopoverScopeVariables(definition) as CSSProperties),
        left: props.left,
        top: props.top,
        // 앱의 절대 배치 상자처럼 글자 폭대로 선다. 차트 오른쪽 끝 가까이에서도 줄이 꺾이지 않는다
        width: 'max-content',
        opacity: props.hidden === true ? 0 : undefined,
        pointerEvents: 'none',
      }}
    >
      <PopoverCaret testID={`${props.testID}-caret`} {...props.caret} />
      <Text testID={`${props.testID}-title`} className="text-10 text-text-muted">
        {props.title}
      </Text>
      <Text testID={`${props.testID}-value`} className={`text-10 font-bold ${props.fall ? 'text-fall-ink' : 'text-rise-ink'}`} style={TABULAR_NUMS}>
        {props.value}
      </Text>
      {props.sub !== undefined && (
        <Text testID={`${props.testID}-sub`} className="text-10 text-text-muted" style={TABULAR_NUMS}>
          {props.sub}
        </Text>
      )}
    </div>
  )
}

export function TrendSection(
  props: ComponentProps<typeof AppTrendSection> & {
    /** 처음 고른 막대의 기간. 없으면 고르지 않은 장면이다 */
    readonly pickedPeriodKey?: string
  },
): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const [mode, setMode] = useState<StatsValueMode>('순수익')
  const [chartRef, chart] = useBoxSize()
  const [bubbleRef, bubbleSize] = useBoxSize()
  const width = chart?.width ?? INITIAL_WIDTH

  const series = totalsSeries(props.days, props.trend)
  const lastPeriodKey = props.trend[props.trend.length - 1].periodKey
  const scope = `${props.trend[0].periodKey}|${lastPeriodKey}|${mode}`
  /** 고른 막대. 어느 구간 · 보기에서 골랐는지 함께 들어, 그것이 바뀌면 고름이 풀린다 */
  const [picked, setPicked] = useState<{ scope: string; index: number } | null>(() => {
    const index = props.trend.findIndex((range) => range.periodKey === props.pickedPeriodKey)
    return index < 0 ? null : { scope, index }
  })
  const selected = picked !== null && picked.scope === scope ? picked.index : null
  const toggle = (index: number): void => setPicked(selected === index ? null : { scope, index })
  const values = series.map((totals) => statsValueOf(totals, mode))
  const net = mode === '순수익'

  const plotWidth = Math.max(width - AXIS_LEFT, 1)
  const chartHeight = trendChartHeight(useDesignLayout())
  const plotHeight = chartHeight - TOP_PAD - AXIS_BOTTOM
  const slot = plotWidth / series.length
  const { low, high, ticks } = trendScale(values)
  const y = (value: number): number => TOP_PAD + ((high - value) / (high - low)) * plotHeight
  const barWidth = Math.min(slot * 0.5, 22)

  const pickedTotals = selected === null ? null : series[selected]
  const average = values.reduce((sum, value) => sum + value, 0) / values.length
  const span = props.cycle === 'weekly' ? `${series.length}주` : `${series.length}개월`
  const bubble = trendBubbleAt({
    chartWidth: width,
    chartHeight,
    barCenterX: AXIS_LEFT + slot * (selected ?? 0) + slot / 2,
    barWidth,
    // 음수 막대의 위끝은 0 선이다.
    barTop: Math.min(y(0), y(selected === null ? 0 : values[selected])),
    size: bubbleSize ?? { width: 0, height: 0 },
  })

  return (
    <StatsSection
      title="추이"
      testID="stats-trend"
      aside={
        <Text testID="stats-trend-average" className="text-11 text-text-muted" style={TABULAR_NUMS}>
          {`${span} 평균 ${mode} ${net ? formatMesoNet(average) : formatMesoCompact(average)}`}
        </Text>
      }
      trailing={<Segment size="sm" options={STATS_VALUE_MODES} selected={mode} onSelect={setMode} />}
    >
      <div ref={chartRef} className="rn-view">
        <svg width={width} height={chartHeight} style={SVG_FONT}>
          {ticks.map((tick) => (
            <line
              key={`grid-${tick}`}
              x1={AXIS_LEFT}
              x2={width}
              y1={y(tick)}
              y2={y(tick)}
              stroke={definition.border}
              strokeWidth={tick === 0 ? 1 : 0.6}
              strokeDasharray={tick === 0 ? undefined : '2 3'}
            />
          ))}
          {ticks.map((tick) => (
            <text key={`tick-${tick}`} x={AXIS_LEFT - 6} y={y(tick) + 3} fontSize={9} fill={definition.textDisabled} textAnchor="end">
              {net ? formatMesoNet(tick) : formatMesoCompact(tick)}
            </text>
          ))}
          {values.map((value, index) => {
            const x = AXIS_LEFT + slot * index + slot / 2
            const color = mode === '지출' || (net && value < 0) ? definition.fallInk : definition.riseInk
            const from = y(0)
            const to = value === 0 ? from : Math.abs(y(value) - from) < 1 ? from + Math.sign(y(value) - from) : y(value)
            const height = Math.abs(to - from)
            return (
              <rect
                key={props.trend[index].periodKey}
                x={x - barWidth / 2}
                y={to < from ? from - height : from}
                width={barWidth}
                height={height}
                rx={3}
                fill={color}
                opacity={selected === null || index === selected ? 0.95 : 0.45}
              />
            )
          })}
          {props.trend.flatMap((range, index) => {
            const lines = statsAxisLines(props.cycle, range.periodKey)
            return lines.map((line, row) => (
              <text
                key={`x-${range.periodKey}-${row}`}
                x={AXIS_LEFT + slot * index + slot / 2}
                y={chartHeight - 5 - (lines.length - 1 - row) * AXIS_LINE}
                fontSize={9}
                fontWeight={index === selected ? '700' : '400'}
                fill={index === selected ? definition.text : definition.textMuted}
                textAnchor="middle"
              >
                {line}
              </text>
            ))
          })}
        </svg>

        {/* 누르는 자리. 막대가 가늘어 칸 전체를 받는다 */}
        <View className="absolute bottom-0 top-0 flex-row" style={{ left: AXIS_LEFT, right: 0 }}>
          {props.trend.map((range, index) => (
            <Pressable
              key={`hit-${range.periodKey}`}
              role="button"
              aria-label={`${statsPeriodTitle(props.cycle, range.periodKey)} 보기`}
              onPress={() => toggle(index)}
              className="flex-1"
            />
          ))}
        </View>

        {pickedTotals !== null && selected !== null && (
          <ChartBubble
            testID="stats-trend-bubble"
            measureRef={bubbleRef}
            left={bubble.left}
            top={bubble.top}
            caret={bubble.caret}
            hidden={bubbleSize === null}
            title={statsPeriodTitle(props.cycle, props.trend[selected].periodKey)}
            value={net ? `순수익 ${formatMesoNet(pickedTotals.netMeso)}` : `${mode} ${formatMesoCompact(statsValueOf(pickedTotals, mode))}`}
            fall={mode === '지출' || (net && pickedTotals.netMeso < 0)}
            sub={net ? `수입 ${formatMesoCompact(pickedTotals.incomeMeso)} · 지출 ${formatMesoCompact(pickedTotals.expenseMeso)}` : undefined}
          />
        )}
      </div>
    </StatsSection>
  )
}
