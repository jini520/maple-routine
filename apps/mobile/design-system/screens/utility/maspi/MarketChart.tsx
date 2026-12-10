/**
 * MASPI 상세 시세 그래프의 브라우저 판. 날마다의 기준가 꺾은선과 범위 띠, 오른쪽 눈금, 아래 날짜다.
 *
 * 앱은 선과 띠를 victory-native(Skia)로 그리고 글자를 앱의 `Text` 로 얹는다. 브라우저 판은 앱 차트의 그림 영역(위아래 여백 6 · 오른쪽 눈금
 * 자리 34)을 같게 두고 선과 띠를 SVG 로 그린다. 폭은 재서 쓰고, 재기 전에는 기기에서 카드 안의 폭이다
 */
import { useLayoutEffect, useState } from 'react'

import { bandSegments, chartDateIndexes, chartDateLabel, formatTick, niceScale, trendOf } from '@maple-routine/core/features/market/format'

import type { MarketChart as AppMarketChart } from '../../../../src/app/utility/maspi/MarketChart'
import { toneColor } from '../../../../src/app/utility/maspi/tone'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { DESIGN_SCREEN_LAYOUT } from '../../../device'
import { Text } from '../../../parts/atoms/Text'
import { useThemeAppearance } from '../../../theme'

/** 그림 영역의 높이. 날짜 줄은 그 아래다 */
const PLOT_HEIGHT = 190
const DATE_ROW_HEIGHT = 18
/** 오른쪽 눈금 글자의 자리 */
const TICK_LANE = 34
/** 그림 영역의 위아래 여백. 앱 차트의 `padding` 이다 */
const PLOT_PADDING = 6
/** 날짜 글자를 가운데에 맞추는 상자의 폭 */
const LABEL_BOX = 120
/** 재기 전의 폭. 기기 콘텐츠 폭에서 화면 좌우 여백 16 과 카드 안 여백 14 를 뺀 값이다 */
const DEVICE_CHART_WIDTH = DESIGN_SCREEN_LAYOUT.contentWidthPx - 16 * 2 - 14 * 2

/**
 * MASPI 상세의 시세 그래프
 * @example <MarketChart series={sliceSeries(market.series, period)} />
 */
export function MarketChart(props: Parameters<typeof AppMarketChart>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(DEVICE_CHART_WIDTH)
  useLayoutEffect(() => {
    if (node === null) return undefined
    const measure = (): void => setWidth(node.offsetWidth === 0 ? DEVICE_CHART_WIDTH : node.offsetWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  const { series } = props
  // 범위가 없는 날도 있고 범위가 기준가 한쪽에 설 수도 있어, 눈금은 기준가와 범위를 함께 담는다
  const scale = niceScale(
    Math.min(...series.map((point) => Math.min(point.price, point.low ?? point.price))),
    Math.max(...series.map((point) => Math.max(point.price, point.high ?? point.price))),
  )
  const color = toneColor(trendOf(series.map((point) => point.price)), definition)
  const area = { left: 0, right: width - TICK_LANE, top: PLOT_PADDING, bottom: PLOT_HEIGHT - PLOT_PADDING }
  const yOf = (value: number): number => area.top + ((scale.hi - value) / (scale.hi - scale.lo)) * (area.bottom - area.top)
  const xOf = (index: number): number => (series.length < 2 ? area.left : area.left + (index / (series.length - 1)) * (area.right - area.left))
  const line = series.map((point, index) => `${index === 0 ? 'M' : 'L'} ${xOf(index)} ${yOf(point.price)}`).join(' ')
  const bands = bandSegments(series).map(([start, end]) => {
    const days = series.slice(start, end + 1).map((point, k) => ({ x: xOf(start + k), low: point.low ?? point.price, high: point.high ?? point.price }))
    const upper = days.map((day) => `${day.x},${yOf(day.high)}`)
    const lower = [...days].reverse().map((day) => `${day.x},${yOf(day.low)}`)
    return { key: start, points: [...upper, ...lower].join(' ') }
  })

  return (
    <div ref={setNode} data-testid="market-chart" className="rn-view" style={{ height: PLOT_HEIGHT + DATE_ROW_HEIGHT }}>
      <svg width={width} height={PLOT_HEIGHT} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden>
        {scale.ticks.map((tick) => (
          <line key={tick} x1={area.left} x2={area.right} y1={yOf(tick)} y2={yOf(tick)} stroke={definition.track} strokeWidth={1} />
        ))}
        {bands.map((band) => (
          <polygon key={band.key} points={band.points} fill={color} fillOpacity={0.14} />
        ))}
        <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {scale.ticks.map((tick) => (
        <Text
          key={tick}
          className="absolute text-9 text-text-muted"
          style={[TABULAR_NUMS, { left: area.right + 6, top: yOf(tick) - 6.5 }]}
        >
          {formatTick(tick, scale.step)}
        </Text>
      ))}

      {chartDateIndexes(series.length).map((index, k, all) => {
        // 처음과 끝 날짜는 그림 영역의 양 끝에 붙인다. 가운데에 맞추면 반이 그림 밖으로 나가거나 점에서 멀어진다
        const edge = k === 0 ? 'start' : k === all.length - 1 ? 'end' : 'center'
        const left = edge === 'start' ? area.left : edge === 'end' ? area.right - LABEL_BOX : xOf(index) - LABEL_BOX / 2
        return (
          <Text
            key={index}
            className={`absolute text-10 text-text-muted ${edge === 'start' ? 'text-left' : edge === 'end' ? 'text-right' : 'text-center'}`}
            style={[TABULAR_NUMS, { top: PLOT_HEIGHT + 3, left, width: LABEL_BOX }]}
          >
            {chartDateLabel(series[index].date)}
          </Text>
        )
      })}
    </div>
  )
}
