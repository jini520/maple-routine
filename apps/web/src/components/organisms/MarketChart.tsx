'use client'

import { bandSegments, chartDateIndexes, chartDateLabel, formatTick, niceScale, trendOf } from '@maple-routine/core/features/market/format'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { CARET_WIDTH, centerBubble } from '@maple-routine/core/lib/popover-anchor'
import { CHART_BUBBLE_CARET_INSET } from '@maple-routine/core/lib/stats/chart-bubble'
import type { MarketSeriesPoint } from '@maple-routine/core/server/market'
import { useState, type PointerEvent } from 'react'

import { TONE_TEXT } from '../../lib/market-tone'
import { useElementWidth } from '../../lib/use-element-width'
import { ChartBubble } from '../molecules/ChartBubble'

/** 그림 영역의 높이. 날짜 줄은 그 아래다 */
const PLOT_HEIGHT = 282
const DATE_ROW_HEIGHT = 18
/** 그림 영역 위아래 여백. 선 굵기가 끝에서 잘리지 않게 한다 */
const PLOT_PAD = 6
/** 오른쪽 눈금 글자의 자리 */
const TICK_LANE = 34
/** 시안의 그래프 폭. 재기 전 첫 그림이 쓴다 */
const CHART_WIDTH = 756
/** 말풍선이 그림 영역 위에서 떨어지는 거리 */
const TIP_TOP = 2

/** 앞으로 잇고 다시 거꾸로 이어 닫는 띠 경로 */
function bandPath(points: readonly { x: number; high: number; low: number }[]): string {
  const upper = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.high}`).join('')
  const lower = [...points].reverse().map((point) => `L${point.x} ${point.low}`).join('')
  return `${upper}${lower}Z`
}

/**
 * MASPI 상세의 시세 그래프. 앱 상세 그래프와 같이 날마다의 기준가 꺾은선과 범위 띠, 오른쪽 눈금, 아래 날짜다. 띠는 범위가 있는 날끼리만
 * 잇는다. 커서를 올린 날에 세로 점선과 점을 찍고 위에 날짜와 기준가 말풍선을 띄운다. 앱은 누르거나 끌 때다.
 *
 * @example <MarketChart series={sliceSeries(detail.series, period)} />
 */
export function MarketChart({ series }: { readonly series: readonly MarketSeriesPoint[] }) {
  const [chartRef, width] = useElementWidth<HTMLDivElement>(CHART_WIDTH)
  const [hovered, setHovered] = useState<number | null>(null)
  const [tipSize, setTipSize] = useState<{ width: number; height: number } | null>(null)

  const right = Math.max(width - TICK_LANE, 1)
  const top = PLOT_PAD
  const bottom = PLOT_HEIGHT - PLOT_PAD
  // 범위가 없는 날도 있고 범위가 기준가 한쪽에 설 수도 있어, 눈금은 기준가와 범위를 함께 담는다.
  const scale = niceScale(
    Math.min(...series.map((point) => Math.min(point.price, point.low ?? point.price))),
    Math.max(...series.map((point) => Math.max(point.price, point.high ?? point.price))),
  )
  const yOf = (value: number) => top + ((scale.hi - value) / (scale.hi - scale.lo)) * (bottom - top)
  const xOf = (index: number) => (series.length < 2 ? 0 : (index / (series.length - 1)) * right)
  const tone = TONE_TEXT[trendOf(series.map((point) => point.price))]
  const line = series.map((point, index) => `${index === 0 ? 'M' : 'L'}${xOf(index)} ${yOf(point.price)}`).join('')
  const dates = chartDateIndexes(series.length)

  // 기간을 바꿔 날이 줄면 올려 둔 자리가 끝을 넘을 수 있다.
  const point = hovered === null ? undefined : series[hovered]
  const tip =
    hovered === null
      ? null
      : centerBubble({
          containerWidth: width,
          anchorCenterX: xOf(hovered),
          bubbleWidth: tipSize?.width ?? 0,
          caretSize: CARET_WIDTH,
          caretInset: CHART_BUBBLE_CARET_INSET,
        })

  const hover = (event: PointerEvent<HTMLDivElement>) => {
    if (series.length === 0) return
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    setHovered(Math.min(series.length - 1, Math.max(0, Math.round((x / right) * (series.length - 1)))))
  }

  return (
    <div ref={chartRef} className="relative" style={{ height: PLOT_HEIGHT + DATE_ROW_HEIGHT }}>
      {/* `180.4억` 처럼 긴 눈금은 글자 자리(`TICK_LANE`)를 넘는다. 앱처럼 잘리지 않고 카드 여백까지 그린다 */}
      <svg aria-hidden="true" width={width} height={PLOT_HEIGHT + DATE_ROW_HEIGHT} className={`block overflow-visible ${tone}`}>
        {/* 눈금선은 고른 눈금에만 긋는다 */}
        {scale.ticks.map((tick) => (
          <line key={`grid-${tick}`} x1={0} x2={right} y1={yOf(tick)} y2={yOf(tick)} className="stroke-control-track" strokeWidth={1} />
        ))}
        {bandSegments(series).map(([start, end]) => (
          <path
            key={`band-${start}`}
            d={bandPath(
              series.slice(start, end + 1).map((day, offset) => ({
                x: xOf(start + offset),
                high: yOf(day.high ?? day.price),
                low: yOf(day.low ?? day.price),
              })),
            )}
            fill="currentColor"
            opacity={0.14}
          />
        ))}
        {hovered === null ? null : (
          <line
            x1={xOf(hovered)}
            x2={xOf(hovered)}
            y1={top}
            y2={bottom}
            className="stroke-text-muted"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}
        <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        {point === undefined || hovered === null ? null : (
          <>
            {/* 카드 색 테를 둘러 선 위에서 점이 떠 보이게 한다 */}
            <circle cx={xOf(hovered)} cy={yOf(point.price)} r={6.5} className="fill-panel" />
            <circle cx={xOf(hovered)} cy={yOf(point.price)} r={4.5} fill="currentColor" />
          </>
        )}
        {scale.ticks.map((tick) => (
          <text
            key={`tick-${tick}`}
            x={right + 6}
            y={yOf(tick)}
            dominantBaseline="central"
            className="fill-text-muted text-9 tabular-nums"
          >
            {formatTick(tick, scale.step)}
          </text>
        ))}
        {dates.map((index, k) => {
          // 처음과 끝 날짜는 그림 영역의 양 끝에 붙인다. 가운데에 맞추면 반이 그림 밖으로 나가거나 점에서 멀어진다.
          const anchor = k === 0 ? 'start' : k === dates.length - 1 ? 'end' : 'middle'
          return (
            <text
              key={`date-${index}`}
              x={anchor === 'start' ? 0 : anchor === 'end' ? right : xOf(index)}
              y={PLOT_HEIGHT + 3}
              textAnchor={anchor}
              dominantBaseline="hanging"
              className="fill-text-muted text-10 tabular-nums"
            >
              {chartDateLabel(series[index].date)}
            </text>
          )
        })}
      </svg>

      {/* 커서를 받는 자리. 그림 영역 전체다 */}
      <div
        className="absolute top-0 left-0"
        style={{ width: right, height: PLOT_HEIGHT }}
        onPointerMove={hover}
        onPointerDown={hover}
        onPointerLeave={() => setHovered(null)}
      />

      {point === undefined || tip === null ? null : (
        <ChartBubble
          placement={{ left: tip.left, top: TIP_TOP, caret: { edge: 'bottom', left: tip.caretLeft } }}
          measured={tipSize !== null}
          onMeasure={setTipSize}
        >
          <span className="flex flex-col items-center tabular-nums">
            <span className="text-11 text-text-muted">{chartDateLabel(point.date)}</span>
            <span className="text-xs font-bold text-text">{formatMesoUnits(point.price)}</span>
          </span>
        </ChartBubble>
      )}
    </div>
  )
}
