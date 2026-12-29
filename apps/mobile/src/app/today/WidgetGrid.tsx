/**
 * 위젯 격자. 배치(`widgets/layout.ts`)와 표(`widgets/registry.ts`)를 잇는 껍데기.
 *
 * 지키는 것 셋.
 *
 * ① **폭은 재지 않고 계산한다.** 칸 폭은 창 폭 하나에서 나온다. 재면 첫 프레임이 0 이다.
 * ② **높이는 내용이 정하고, 같은 줄은 가장 높은 타일에 맞춘다.** 줄을 `flex-row` 로 두고 타일을
 *    `stretch` 로 늘리면, 높이를 재거나 계산하지 않아도 줄 높이가 가장 높은 타일이 된다. 카드가
 *    타일 높이를 채워야 나란히 놓인 카드의 아래 끝이 맞는다.
 * ③ **좌우 여백을 여기서 안 그린다.** 앱 공통 `px-4` 는 화면의 래퍼가 준다. 여기서 또 주면 두 겹이
 *    되는데 칸 폭 계산은 `창폭 − 32` 를 전제로 서 있다.
 *
 * 태블릿은 줄의 표(`TABLET_LAYOUT`)를 따라 2:1 로 나눈 줄과 위아래로 쌓은 칸을 그린다. 세로와 가로가 같은 상자 구조와 key 를
 * 써야 화면을 돌려도 위젯이 새로 마운트되지 않는다.
 */

import { Pressable, View, type ViewStyle } from 'react-native'

import { Card } from '../../components/atoms'
import { useScreenLayout } from '../../lib/screen-layout'
import { resolveWidgetGridMetrics, tileWidthPx } from '@maple-routine/core/lib/today/widget-grid-metrics'
import { groupWidgetRows, moveTilesToEnd } from '@maple-routine/core/lib/today/widget-layout'
import { useOpenTab } from '../../hooks/useOpenTab'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import type { TodayViewModel } from '@maple-routine/core/features/today/view-model'
import {
  TABLET_GAP_PX,
  TABLET_TILE_STYLE,
  TILE_LAYOUT,
  WIDE_CRYSTAL_LAYOUT,
  tabletCellWidths,
  tabletRowsOf,
} from './widgets/layout'
import { WIDGETS, WIDGET_BY_ID } from './widgets/registry'
import type { WidgetId, WidgetTarget } from './widgets/types'

export interface WidgetGridProps {
  data: TodayViewModel
}

/** 위젯 하나의 타일. 카드로 감싸고, 갈 곳이 있으면 타일 전체를 누를 수 있다 */
function Tile(props: {
  id: WidgetId
  data: TodayViewModel
  style: ViewStyle
  /** 참이면 카드 없이 배경 위에 선다 */
  bare?: boolean
  onOpen: (target: WidgetTarget) => void
}): React.JSX.Element {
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
        // 누르는 동안 흐리게 하지 않는다. 위젯 카드 하나가 통째로 흐려지면 다른 카드와 따로 논다.
        <Pressable role="button" onPress={() => props.onOpen(target)} style={{ flexGrow: 1 }}>
          {card}
        </Pressable>
      )}
    </View>
  )
}

export function WidgetGrid({ data }: WidgetGridProps): React.JSX.Element {
  const openTab = useOpenTab()
  const navigation = useScreenNavigation()
  const { kind, contentWidthPx, bodyWidthPx } = useScreenLayout()

  // 보여 줄 것이 없는 위젯은 맨 아래 줄로 내려 다른 모양으로 그린다.
  const lastIds = new Set(
    WIDGETS.filter((widget) => widget.placeLast !== undefined && widget.placeLast(data)).map((widget) => widget.id),
  )

  // 타일 탭은 today(그룹 행)에서 하위 층으로 한 층 내려가는 이동이라, 층이 스택이 된 뒤로는
  // 그냥 그 층을 여는 것으로 끝난다. 바 기록을 손으로 맞출 일이 없다.
  function open(target: WidgetTarget): void {
    if (target === 'DropPrice' || target === 'UtilityMaspi') {
      navigation.navigate(target)
      return
    }
    openTab(target)
  }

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
                    onOpen={open}
                  />
                ) : (
                  <View key={ids[0]} testID="widget-stack" style={{ width: widths[cellIndex], gap: TABLET_GAP_PX }}>
                    {ids.map((id) => (
                      <Tile key={id} id={id} data={data} style={TABLET_TILE_STYLE.stacked} onOpen={open} />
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

              return <Tile key={placement.id} id={placement.id} data={data} style={{ width: widthPx, marginLeft }} onOpen={open} />
            })}
          </View>
        )
      })}
    </View>
  )
}
