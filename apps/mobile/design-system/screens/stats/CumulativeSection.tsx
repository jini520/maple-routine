/**
 * 누적 순수익 섹션의 브라우저 판. 시작 날짜부터 고른 기간까지 순수익을 더해 큰 숫자와 선으로 그린다. 시작 날짜는 큰 숫자 줄 오른쪽의 알약에
 * 적고, 고르지 않으면 기록이 처음 있는 날부터다. 기간을 누르면 그 기간까지의 누적이 말풍선으로 뜬다.
 *
 * 앱의 선은 화면에 들어오면 왼쪽부터 그려지고, 브라우저 판은 다 그린 모양이다. 처음 고른 점은 장면이 `pickedPeriodKey` 로 준다. 장면은
 * 멈춘 한 장이라 시작 날짜 알약을 눌러도 달력이 뜨지 않는다
 */
import { useId, useState, type ComponentProps } from 'react'

import { cumulativeNet, totalsSeries } from '@maple-routine/core/features/stats/aggregate'
import { cumulativeRanges } from '@maple-routine/core/features/stats/periods'
import { formatMesoNet } from '@maple-routine/core/lib/cashbook/meso-compact'
import { pointBubbleAt } from '@maple-routine/core/lib/stats/chart-bubble'
import { statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'

import type { CumulativeSection as AppCumulativeSection } from '../../../src/app/stats/CumulativeSection'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { DateSelect } from '../../parts/molecules/DateSelect'
import { useThemeAppearance } from '../../theme'
import { StatsSection, useBoxSize } from './StatsSection'
import { ChartBubble } from './TrendSection'

/** 고른 점의 반지름 */
const POINT_RADIUS = 4
const CHART_HEIGHT = 96
const TOP_PAD = 8
const BOTTOM_PAD = 8
/** 앱이 폭을 재기 전에 쓰는 폭 */
const INITIAL_WIDTH = 312

function noop(): void {}

export function CumulativeSection(
  props: ComponentProps<typeof AppCumulativeSection> & {
    /** 처음 고른 점의 기간. 없으면 고르지 않은 장면이다 */
    readonly pickedPeriodKey?: string
  },
): React.JSX.Element {
  const { definition } = useThemeAppearance()
  // 한 문서에 장면 여럿이 함께 서서, 자르는 상자 id 가 겹치면 다른 장면의 0 선으로 잘린다
  const clipId = `stats-cumulative-${useId().replace(/[^\w-]/g, '')}`
  const [chartRef, chart] = useBoxSize()
  const [bubbleRef, bubbleSize] = useBoxSize()
  const width = chart?.width ?? INITIAL_WIDTH

  const firstRecordDateKey = Object.keys(props.days).sort()[0] ?? null
  const ranges = cumulativeRanges(props.cycle, props.periodKey, props.startDateKey ?? firstRecordDateKey)
  const points = cumulativeNet(totalsSeries(props.days, ranges))
  const scope = `${props.periodKey}|${ranges[0].from}`
  /** 고른 점. 어느 기간 · 시작 날짜에서 골랐는지 함께 들어, 그것이 바뀌면 고름이 풀린다 */
  const [picked, setPicked] = useState<{ scope: string; index: number } | null>(() => {
    const index = ranges.findIndex((range) => range.periodKey === props.pickedPeriodKey)
    return index < 0 ? null : { scope, index }
  })
  const selected = picked !== null && picked.scope === scope && picked.index < points.length ? picked.index : null
  const togglePoint = (index: number): void => setPicked(selected === index ? null : { scope, index })
  const total = points[points.length - 1]
  const start = ranges[0].from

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

  return (
    <StatsSection title="누적 순수익" testID="stats-cumulative">
      <View testID="stats-cumulative-total-row" className="flex-row items-center justify-between gap-2">
        <Text testID="stats-cumulative-total" className={`text-2xl font-bold ${total >= 0 ? 'text-rise-ink' : 'text-fall-ink'}`} style={TABULAR_NUMS}>
          {formatMesoNet(total)} <Text className="text-xs font-normal text-text-muted">메소</Text>
        </Text>
        <View className="flex-row items-center gap-2">
          <DateSelect dateKey={start} label="누적 시작 날짜" testID="stats-cumulative-start" onPress={noop} />
          <Text className="text-11 text-text-muted">부터</Text>
        </View>
      </View>

      <div ref={chartRef} className="rn-view">
        <View style={{ height: CHART_HEIGHT, overflow: 'hidden', width }}>
          <svg width={width} height={CHART_HEIGHT}>
            {/* 0 선을 경계로 같은 선을 두 번 그려 자른다. 위는 수익 색, 아래(누적이 음수인 구간)는 지출 색이다 */}
            <defs>
              <clipPath id={`${clipId}-above`}>
                <rect x={0} y={0} width={width} height={zeroY} />
              </clipPath>
              <clipPath id={`${clipId}-below`}>
                <rect x={0} y={zeroY} width={width} height={CHART_HEIGHT - zeroY} />
              </clipPath>
            </defs>
            <line x1={0} x2={width} y1={zeroY} y2={zeroY} stroke={definition.border} strokeWidth={1} />
            <path d={area} fill={definition.riseInk} fillOpacity={0.1} clipPath={`url(#${clipId}-above)`} />
            <path d={area} fill={definition.fallInk} fillOpacity={0.1} clipPath={`url(#${clipId}-below)`} />
            <path
              data-testid="stats-cumulative-line-above"
              d={line}
              fill="none"
              stroke={definition.riseInk}
              strokeWidth={2}
              strokeLinejoin="round"
              clipPath={`url(#${clipId}-above)`}
            />
            <path
              data-testid="stats-cumulative-line-below"
              d={line}
              fill="none"
              stroke={definition.fallInk}
              strokeWidth={2}
              strokeLinejoin="round"
              clipPath={`url(#${clipId}-below)`}
            />
            {selected !== null && (
              <>
                <line x1={x(selected)} x2={x(selected)} y1={TOP_PAD} y2={y(0)} stroke={definition.textDisabled} strokeDasharray="2 3" />
                <circle cx={x(selected)} cy={y(points[selected])} r={POINT_RADIUS} fill={definition.surface} stroke={pointColor} strokeWidth={2} />
              </>
            )}
          </svg>
        </View>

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
          <ChartBubble
            testID="stats-cumulative-bubble"
            measureRef={bubbleRef}
            left={bubble.left}
            top={bubble.top}
            caret={bubble.caret}
            hidden={bubbleSize === null}
            title={`${statsPeriodTitle(props.cycle, ranges[selected].periodKey)}까지`}
            value={formatMesoNet(points[selected])}
            fall={points[selected] < 0}
          />
        )}
      </div>
    </StatsSection>
  )
}
