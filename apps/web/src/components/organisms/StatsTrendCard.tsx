'use client'

import { totalsSeries, type DaysByDate } from '@maple-routine/core/features/stats/aggregate'
import { STATS_VALUE_MODES, statsValueOf, type StatsValueMode } from '@maple-routine/core/features/stats/character-bars'
import type { StatsPeriodRange } from '@maple-routine/core/features/stats/periods'
import { formatMesoCompact, formatMesoNet } from '@maple-routine/core/lib/cashbook/meso-compact'
import { trendBubbleAt } from '@maple-routine/core/lib/stats/chart-bubble'
import { statsAxisLines, statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'
import { trendScale } from '@maple-routine/core/lib/stats/trend-scale'
import type { BossCycle } from '@maple-routine/core/types'
import { useState } from 'react'

import { useFrame } from '../../frame/use-frame'
import { useElementWidth } from '../../lib/use-element-width'
import { ChartBubble } from '../molecules/ChartBubble'
import { Segment } from '../molecules/Segment'
import { StatsSection } from '../molecules/StatsSection'

/** 그래프 높이. 좁은 폭은 앱과 같고, 카드가 넓은 나머지는 그보다 높다 */
export const TREND_CHART_HEIGHT = { wide: 190, mid: 190, phone: 162 } as const
/** 시안의 그래프 폭. 재기 전 첫 그림이 쓴다 */
const CHART_WIDTH = 560
const AXIS_LEFT = 46
/** 축 글자 두 줄(`10월` · `1주차`) 자리 */
const AXIS_BOTTOM = 32
const AXIS_LINE = 12
const TOP_PAD = 8
const BAR_MAX_WIDTH = 18

/**
 * 통계의 추이 카드. 앱 추이 카드와 같은 값(주간 8주 · 월간 6개월의 순수익 · 수입 · 지출)을 같은 눈금으로 그린다. 막대를 누르면 그 막대만
 * 진해지고 말풍선이 막대 위에, 자리가 없으면 옆에 선다. 다시 누르거나 기간 · 보기를 바꾸면 풀린다.
 *
 * @example <StatsTrendCard days={days} cycle={cycle} trend={ranges.trend} />
 */
export function StatsTrendCard({
  days,
  cycle,
  trend,
}: {
  readonly days: DaysByDate
  readonly cycle: BossCycle
  /** 오래된 것부터이고 마지막이 고른 기간이다 */
  readonly trend: readonly StatsPeriodRange[]
}) {
  const chartHeight = TREND_CHART_HEIGHT[useFrame()]
  const [mode, setMode] = useState<StatsValueMode>('순수익')
  /** 고른 막대. 어느 구간 · 보기에서 골랐는지 함께 들어, 그것이 바뀌면 고름이 풀린다 */
  const [picked, setPicked] = useState<{ scope: string; index: number } | null>(null)
  const [bubbleSize, setBubbleSize] = useState<{ width: number; height: number } | null>(null)
  const [chartRef, width] = useElementWidth<HTMLDivElement>(CHART_WIDTH)

  const series = totalsSeries(days, trend)
  const scope = `${trend[0].periodKey}|${trend[trend.length - 1].periodKey}|${mode}`
  const selected = picked !== null && picked.scope === scope ? picked.index : null
  const toggle = (index: number) => setPicked(selected === index ? null : { scope, index })
  const values = series.map((totals) => statsValueOf(totals, mode))
  const net = mode === '순수익'
  const format = (value: number) => (net ? formatMesoNet(value) : formatMesoCompact(value))

  const plotWidth = Math.max(width - AXIS_LEFT, 1)
  const plotHeight = chartHeight - TOP_PAD - AXIS_BOTTOM
  const slot = plotWidth / series.length
  const { low, high, ticks } = trendScale(values)
  const y = (value: number) => TOP_PAD + ((high - value) / (high - low)) * plotHeight
  const barWidth = Math.min(slot * 0.5, BAR_MAX_WIDTH)
  const centerOf = (index: number) => AXIS_LEFT + slot * index + slot / 2

  const average = values.reduce((sum, value) => sum + value, 0) / values.length
  const span = cycle === 'weekly' ? `${series.length}주` : `${series.length}개월`
  const pickedTotals = selected === null ? null : series[selected]
  const bubble = trendBubbleAt({
    chartWidth: width,
    chartHeight,
    barCenterX: centerOf(selected ?? 0),
    barWidth,
    // 음수 막대의 위끝은 0 선이다.
    barTop: Math.min(y(0), y(selected === null ? 0 : values[selected])),
    size: bubbleSize ?? { width: 0, height: 0 },
  })

  return (
    <StatsSection
      title="추이"
      aside={<span className="whitespace-nowrap text-11 text-text-muted tabular-nums">{`${span} 평균 ${mode} ${format(average)}`}</span>}
      trailing={<Segment label="추이 보기" size="xs" options={STATS_VALUE_MODES} selected={mode} onSelect={setMode} />}
    >
      <div ref={chartRef} className="relative" style={{ height: chartHeight }}>
        <svg aria-hidden="true" width={width} height={chartHeight} className="block">
          {ticks.map((tick) => (
            <line
              key={`grid-${tick}`}
              x1={AXIS_LEFT}
              x2={width}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-line"
              strokeWidth={tick === 0 ? 1 : 0.6}
              strokeDasharray={tick === 0 ? undefined : '2 3'}
            />
          ))}
          {ticks.map((tick) => (
            <text key={`tick-${tick}`} x={AXIS_LEFT - 6} y={y(tick) + 3} textAnchor="end" className="fill-text-subtle text-9 tabular-nums">
              {format(tick)}
            </text>
          ))}
          {values.map((value, index) => {
            const from = y(0)
            // 0 이 아닌 값은 1px 이라도 선다. 아주 작은 값이 0 과 같아 보이면 그 기간에 기록이 없는 것으로 읽힌다.
            const to = value === 0 ? from : Math.abs(y(value) - from) < 1 ? from + Math.sign(y(value) - from) : y(value)
            return (
              <rect
                key={trend[index].periodKey}
                x={centerOf(index) - barWidth / 2}
                y={Math.min(from, to)}
                width={barWidth}
                height={Math.abs(to - from)}
                rx={3}
                className={mode === '지출' || (net && value < 0) ? 'fill-fall' : 'fill-rise'}
                opacity={selected === null || index === selected ? 0.95 : 0.45}
              />
            )
          })}
          {trend.flatMap((range, index) => {
            const lines = statsAxisLines(cycle, range.periodKey)
            return lines.map((line, row) => (
              <text
                key={`x-${range.periodKey}-${row}`}
                x={centerOf(index)}
                y={chartHeight - 5 - (lines.length - 1 - row) * AXIS_LINE}
                textAnchor="middle"
                className={`text-9 ${index === selected ? 'fill-text font-bold' : 'fill-text-muted'}`}
              >
                {line}
              </text>
            ))
          })}
        </svg>

        {/* 누르는 자리. 막대가 가늘어 칸 전체를 받는다 */}
        <div className="absolute inset-y-0 right-0 flex" style={{ left: AXIS_LEFT }}>
          {trend.map((range, index) => (
            <button
              key={`hit-${range.periodKey}`}
              type="button"
              aria-label={`${statsPeriodTitle(cycle, range.periodKey)} 보기`}
              aria-pressed={index === selected}
              onClick={() => toggle(index)}
              className="flex-1"
            />
          ))}
        </div>

        {pickedTotals === null || selected === null ? null : (
          <ChartBubble placement={bubble} measured={bubbleSize !== null} onMeasure={setBubbleSize}>
            <span className="text-10 text-text-muted">{statsPeriodTitle(cycle, trend[selected].periodKey)}</span>
            <span className={`text-10 font-bold tabular-nums ${mode === '지출' || (net && pickedTotals.netMeso < 0) ? 'text-fall' : 'text-rise'}`}>
              {net ? `순수익 ${formatMesoNet(pickedTotals.netMeso)}` : `${mode} ${formatMesoCompact(statsValueOf(pickedTotals, mode))}`}
            </span>
            {net ? (
              <span className="text-10 text-text-muted tabular-nums">
                {`수입 ${formatMesoCompact(pickedTotals.incomeMeso)} · 지출 ${formatMesoCompact(pickedTotals.expenseMeso)}`}
              </span>
            ) : null}
          </ChartBubble>
        )}
      </div>
    </StatsSection>
  )
}
