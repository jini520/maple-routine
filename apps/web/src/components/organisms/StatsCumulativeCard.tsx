'use client'

import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { cumulativeNet, totalsSeries, type DaysByDate } from '@maple-routine/core/features/stats/aggregate'
import { cumulativeRanges } from '@maple-routine/core/features/stats/periods'
import { formatMesoNet } from '@maple-routine/core/lib/cashbook/meso-compact'
import { pointBubbleAt } from '@maple-routine/core/lib/stats/chart-bubble'
import { statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'
import type { BossCycle } from '@maple-routine/core/types'
import { useId, useState } from 'react'

import { useElementWidth } from '../../lib/use-element-width'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { ChartBubble } from '../molecules/ChartBubble'
import { DateSelect } from '../molecules/DateSelect'
import { StatsSection } from '../molecules/StatsSection'
import { CalendarPopover } from './CalendarPopover'

/** 고른 점의 반지름 */
const POINT_RADIUS = 4
const CHART_HEIGHT = 96
/** 시안의 그래프 폭. 재기 전 첫 그림이 쓴다 */
const CHART_WIDTH = 357
const TOP_PAD = 8
const BOTTOM_PAD = 8

/**
 * 통계의 누적 순수익 카드. 앱 카드와 같이 시작 날짜부터 고른 기간까지 순수익을 더해 큰 숫자와 선으로 그린다. 시작 날짜는 큰 숫자 줄
 * 오른쪽의 알약을 눌러 달력에서 고르고, 고르지 않으면 기록이 처음 있는 날부터다. 알약은 큰 숫자와 한 줄에 들지 않으면 아래 줄로
 * 내려간다. 기간을 누르면 그 기간까지의 누적이 점 옆 말풍선으로 뜨고, 다시 누르면 닫힌다.
 *
 * @example <StatsCumulativeCard days={days} cycle={cycle} periodKey={periodKey} startDateKey={start} earliest={floor} latest={today} onChangeStart={save} />
 */
export function StatsCumulativeCard({
  days,
  cycle,
  periodKey,
  startDateKey,
  earliest,
  latest,
  onChangeStart,
}: {
  readonly days: DaysByDate
  readonly cycle: BossCycle
  readonly periodKey: string
  /** 더하기 시작하는 날. `null` 이면 기록이 처음 있는 날부터다 */
  readonly startDateKey: string | null
  /** 달력에서 고를 수 있는 첫날 · 끝날 */
  readonly earliest: string
  readonly latest: string
  /** 고른 시작 날짜의 저장. 서버가 받지 않으면 던진다 */
  readonly onChangeStart: (next: string) => void | Promise<void>
}) {
  const [chartRef, width] = useElementWidth<HTMLDivElement>(CHART_WIDTH)
  const [bubbleSize, setBubbleSize] = useState<{ width: number; height: number } | null>(null)
  /** 고른 점. 어느 기간 · 시작 날짜에서 골랐는지 함께 들어, 그것이 바뀌면 고름이 풀린다 */
  const [picked, setPicked] = useState<{ scope: string; index: number } | null>(null)
  const { ref: startRef, rect: startRect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  const [saving, setSaving] = useState(false)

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
  // 한 페이지에 같은 id 가 여럿이면 다른 그림의 자르기를 집는다.
  const clipId = useId()

  const firstRecordDateKey = Object.keys(days).sort()[0] ?? null
  const ranges = cumulativeRanges(cycle, periodKey, startDateKey ?? firstRecordDateKey)
  const points = cumulativeNet(totalsSeries(days, ranges))
  const start = ranges[0].from
  const scope = `${periodKey}|${start}`
  const selected = picked !== null && picked.scope === scope && picked.index < points.length ? picked.index : null
  const togglePoint = (index: number) => setPicked(selected === index ? null : { scope, index })
  const total = points[points.length - 1]

  const low = Math.min(0, ...points)
  const high = Math.max(0, ...points, 1)
  const plotHeight = CHART_HEIGHT - TOP_PAD - BOTTOM_PAD
  const x = (index: number) => (points.length === 1 ? width / 2 : (index / (points.length - 1)) * width)
  const y = (value: number) => TOP_PAD + plotHeight - ((value - low) / (high - low)) * plotHeight
  const line = points.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z`
  const zeroY = y(0)
  const pointX = x(selected ?? 0)
  const bubble = pointBubbleAt({
    chartWidth: width,
    chartHeight: CHART_HEIGHT,
    anchorLeft: pointX - POINT_RADIUS,
    anchorRight: pointX + POINT_RADIUS,
    anchorY: y(selected === null ? 0 : points[selected]),
    size: bubbleSize ?? { width: 0, height: 0 },
  })
  const above = `${clipId}-above`
  const below = `${clipId}-below`

  return (
    <StatsSection title="누적 순수익">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-baseline gap-1 whitespace-nowrap">
          <span className={`text-2xl font-bold ${total >= 0 ? 'text-rise' : 'text-fall'} tabular-nums`}>{formatMesoNet(total)}</span>
          <span className="text-xs text-text-muted">메소</span>
        </p>
        <span className="flex shrink-0 items-center gap-2">
          <DateSelect
            ref={startRef}
            dateKey={start}
            label="누적 시작 날짜"
            expanded={startRect !== null}
            // 서버 답을 기다리는 동안에는 달력을 닫지 않는다. 닫으면 실패했을 때 고른 날이 사라진다.
            onClick={() => {
              if (!saving) toggle()
            }}
          />
          <span className="text-11 text-text-muted">부터</span>
        </span>
      </div>
      {startRect === null ? null : (
        <CalendarPopover
          anchor={startRef}
          anchorRect={startRect}
          selected={start}
          min={earliest}
          max={latest}
          busy={saving}
          onConfirm={(next) => void confirmStart(next)}
          // 저장을 기다리는 동안은 닫지 않는다. 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
          onClose={() => {
            if (!saving) close()
          }}
        />
      )}

      {/* 큰 숫자 줄과 선 사이를 12 더 띄운다. 카드 둘의 높이가 같아 남는 자리를 선 위에 둔다 */}
      <div ref={chartRef} className="relative mt-3" style={{ height: CHART_HEIGHT }}>
        <svg aria-hidden="true" width={width} height={CHART_HEIGHT} className="block">
          {/* 0 선을 경계로 같은 선을 두 번 그려 자른다. 위는 수입 색, 아래(누적이 음수인 구간)는 지출 색이다 */}
          <defs>
            <clipPath id={above}>
              <rect x={0} y={0} width={width} height={zeroY} />
            </clipPath>
            <clipPath id={below}>
              <rect x={0} y={zeroY} width={width} height={CHART_HEIGHT - zeroY} />
            </clipPath>
          </defs>
          <line x1={0} x2={width} y1={zeroY} y2={zeroY} strokeWidth={1} className="stroke-line" />
          <path d={area} fillOpacity={0.1} clipPath={`url(#${above})`} className="fill-rise" />
          <path d={area} fillOpacity={0.1} clipPath={`url(#${below})`} className="fill-fall" />
          <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" clipPath={`url(#${above})`} className="stroke-rise" />
          <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" clipPath={`url(#${below})`} className="stroke-fall" />
          {selected === null ? null : (
            <>
              <line x1={x(selected)} x2={x(selected)} y1={TOP_PAD} y2={zeroY} strokeDasharray="2 3" className="stroke-text-subtle" />
              <circle
                cx={x(selected)}
                cy={y(points[selected])}
                r={POINT_RADIUS}
                strokeWidth={2}
                className={`fill-panel ${points[selected] < 0 ? 'stroke-fall' : 'stroke-rise'}`}
              />
            </>
          )}
        </svg>

        <div className="absolute inset-0 flex">
          {ranges.map((range, index) => (
            <button
              key={range.periodKey}
              type="button"
              aria-label={`${statsPeriodTitle(cycle, range.periodKey)}까지 보기`}
              aria-pressed={index === selected}
              onClick={() => togglePoint(index)}
              className="flex-1"
            />
          ))}
        </div>

        {selected === null ? null : (
          <ChartBubble placement={bubble} measured={bubbleSize !== null} onMeasure={setBubbleSize}>
            <span className="text-10 text-text-muted">{`${statsPeriodTitle(cycle, ranges[selected].periodKey)}까지`}</span>
            <span className={`text-10 font-bold tabular-nums ${points[selected] >= 0 ? 'text-rise' : 'text-fall'}`}>{formatMesoNet(points[selected])}</span>
          </ChartBubble>
        )}
      </div>
    </StatsSection>
  )
}
