/**
 * today 위젯 격자의 브라우저 판. 칸 폭은 그리는 기기의 콘텐츠 폭에서 앱과 같은 계산으로 구하고, 태블릿은 앱과 같은 줄의 표를 따른다.
 * 타일은 누르면 아무 일도 없는 멈춘 장면
 */
import type { TodayViewModel } from '@maple-routine/core/features/today/view-model'
import { resolveWidgetGridMetrics, tileWidthPx } from '@maple-routine/core/lib/today/widget-grid-metrics'
import { groupWidgetRows, moveTilesToEnd } from '@maple-routine/core/lib/today/widget-layout'
import type { CSSProperties } from 'react'

import {
  TABLET_GAP_PX,
  TABLET_TILE_STYLE,
  TILE_LAYOUT,
  WIDE_CRYSTAL_LAYOUT,
  tabletCellWidths,
  tabletRowsOf,
} from '../../../src/app/today/widgets/layout'
import type { WidgetId } from '../../../src/app/today/widgets/types'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { WIDGETS, WIDGET_BY_ID } from './widgets/registry'

export interface WidgetGridProps {
  data: TodayViewModel
}

/** 위젯 하나의 타일. 카드로 감싸고, `bare` 면 카드 없이 배경 위에 선다 */
function Tile(props: { id: WidgetId; data: TodayViewModel; style: CSSProperties; bare?: boolean }): React.JSX.Element {
  const { id, data } = props
  const { Component, target } = WIDGET_BY_ID[id]
  const card =
    props.bare === true ? (
      <Component data={data} />
    ) : (
      <Card testID={`widget-card-${id}`} style={{ flexGrow: 1 }}>
        <Component data={data} />
      </Card>
    )

  return (
    <View testID={`widget-tile-${id}`} style={props.style}>
      {target === undefined ? (
        card
      ) : (
        <Pressable role="button" style={{ flexGrow: 1 }}>
          {card}
        </Pressable>
      )}
    </View>
  )
}

export function WidgetGrid({ data }: WidgetGridProps): React.JSX.Element {
  const { kind, contentWidthPx, bodyWidthPx } = useDesignLayout()

  // 보여 줄 것이 없는 위젯은 맨 아래 줄로 내려 다른 모양으로 그린다.
  const lastIds = new Set(
    WIDGETS.filter((widget) => widget.placeLast !== undefined && widget.placeLast(data)).map((widget) => widget.id),
  )

  if (kind === 'mid' || kind === 'wide') {
    return (
      <View testID="widget-grid" style={{ gap: TABLET_GAP_PX }}>
        {tabletRowsOf(kind, lastIds).map(({ bare, cells }, rowIndex) => {
          const widths = tabletCellWidths(cells, bodyWidthPx)
          return (
            <View
              key={cells[0].ids[0]}
              testID={`widget-row-${rowIndex}`}
              style={{ flexDirection: 'row', alignItems: 'stretch', gap: bare === true ? 0 : TABLET_GAP_PX }}
            >
              {cells.map(({ ids }, cellIndex) =>
                ids.length === 1 ? (
                  <Tile
                    key={ids[0]}
                    id={ids[0]}
                    data={data}
                    bare={bare}
                    style={
                      bare === true
                        ? TABLET_TILE_STYLE[cellIndex === 0 ? 'bareFirst' : 'bareRest']
                        : { width: widths[cellIndex] }
                    }
                  />
                ) : (
                  <View key={ids[0]} testID="widget-stack" style={{ width: widths[cellIndex], gap: TABLET_GAP_PX }}>
                    {ids.map((id) => (
                      <Tile key={id} id={id} data={data} style={TABLET_TILE_STYLE.stacked} />
                    ))}
                  </View>
                ),
              )}
            </View>
          )
        })}
      </View>
    )
  }

  const metrics = resolveWidgetGridMetrics(contentWidthPx)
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
              const leftPx = placement.col * (metrics.colWidthPx + metrics.gapPx)
              const widthPx = tileWidthPx(placement.w, metrics)
              const marginLeft = leftPx - cursorPx
              cursorPx = leftPx + widthPx

              return <Tile key={placement.id} id={placement.id} data={data} style={{ width: widthPx, marginLeft }} />
            })}
          </View>
        )
      })}
    </View>
  )
}
