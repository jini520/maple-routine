/**
 * today 위젯 격자의 브라우저 판. 칸 폭은 그리는 기기의 콘텐츠 폭에서 앱과 같은 계산으로 구하고, 타일은 누르면 아무 일도 없는 멈춘 장면
 */
import type { TodayViewModel } from '@maple-routine/core/features/today/view-model'
import { resolveWidgetGridMetrics, tileWidthPx } from '@maple-routine/core/lib/today/widget-grid-metrics'
import { groupWidgetRows, moveTilesToEnd } from '@maple-routine/core/lib/today/widget-layout'

import { TILE_LAYOUT, WIDE_CRYSTAL_LAYOUT } from '../../../src/app/today/widgets/layout'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { WIDGETS, WIDGET_BY_ID } from './widgets/registry'

export interface WidgetGridProps {
  data: TodayViewModel
}

export function WidgetGrid({ data }: WidgetGridProps): React.JSX.Element {
  const metrics = resolveWidgetGridMetrics(DESIGN_SCREEN_LAYOUT.contentWidthPx)

  // 보여 줄 것이 없는 위젯은 맨 아래 줄로 내려 다른 모양으로 그린다.
  const lastIds = new Set(
    WIDGETS.filter((widget) => widget.placeLast !== undefined && widget.placeLast(data)).map((widget) => widget.id),
  )
  // 메이플 ID 가 둘 이상이면 결정석 위젯이 메이플 ID 마다 칸을 둬야 해서 넓힌 배치를 쓴다.
  const layout = data.crystalLimits.length >= 2 ? WIDE_CRYSTAL_LAYOUT : TILE_LAYOUT
  const rows = groupWidgetRows(moveTilesToEnd(layout, lastIds))

  return (
    <View testID="widget-grid" style={{ gap: metrics.gapPx }}>
      {rows.map((row, rowIndex) => {
        let cursorPx = 0
        return (
          <View key={row[0].id} testID={`widget-row-${rowIndex}`} style={{ flexDirection: 'row', alignItems: 'stretch' }}>
            {row.map((placement) => {
              const { Component, target } = WIDGET_BY_ID[placement.id]
              const leftPx = placement.col * (metrics.colWidthPx + metrics.gapPx)
              const widthPx = tileWidthPx(placement.w, metrics)
              const marginLeft = leftPx - cursorPx
              cursorPx = leftPx + widthPx

              const card = (
                <Card testID={`widget-card-${placement.id}`} style={{ flexGrow: 1 }}>
                  <Component data={data} />
                </Card>
              )

              return (
                <View key={placement.id} testID={`widget-tile-${placement.id}`} style={{ width: widthPx, marginLeft }}>
                  {target === undefined ? (
                    card
                  ) : (
                    <Pressable role="button" style={{ flexGrow: 1 }}>
                      {card}
                    </Pressable>
                  )}
                </View>
              )
            })}
          </View>
        )
      })}
    </View>
  )
}
