/**
 * 드롭 타일 한 분류 줄의 브라우저 판. 카드 하나 안에서 타일을 한 줄로 가로 스크롤하고, 가려진 타일이 남은 쪽은 카드 바탕이 시트 끝까지
 * 늘어난다. 늘어난 폭은 앱과 같은 `cardEdgeStretch` 로, 스크롤 자리 · 줄 전체 폭 · 보이는 폭을 브라우저에서 재서 정한다
 */
import { useLayoutEffect, useRef, useState } from 'react'

import type { DropTileRow as AppDropTileRow } from '../../../src/app/boss-profit/DropTileRow'
import { CARD_EDGE_STRETCH, cardEdgeStretch } from '../../../src/app/boss-profit/drop-tile-row'
import { View } from '../../native'

/** 카드 반경과 안쪽 여백. 타일 칸 반경 10 과 함께 다른 카드 · 칸과 같은 짜임이다 */
const CARD_RADIUS = 14
const CARD_PADDING = 6

export function DropTileRow(props: Parameters<typeof AppDropTileRow>[0]): React.JSX.Element {
  const scroller = useRef<HTMLDivElement>(null)
  const [stretch, setStretch] = useState({ left: 0, right: 0 })

  useLayoutEffect(() => {
    const node = scroller.current
    if (node === null) return
    const measure = (): void => setStretch(cardEdgeStretch(node.scrollLeft, node.scrollWidth, node.clientWidth))
    measure()
    node.addEventListener('scroll', measure)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(node)
    return () => {
      node.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  }, [])

  // 다 늘면 시트 끝에 붙으므로 그쪽 모서리를 편다. 둥근 채로 붙으면 카드가 시트 끝에서 떠 보인다
  const leftRadius = CARD_RADIUS * (1 - stretch.left / CARD_EDGE_STRETCH)
  const rightRadius = CARD_RADIUS * (1 - stretch.right / CARD_EDGE_STRETCH)

  return (
    <View>
      <View
        pointerEvents="none"
        className="bg-surface"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: -stretch.left,
          right: -stretch.right,
          borderTopLeftRadius: leftRadius,
          borderBottomLeftRadius: leftRadius,
          borderTopRightRadius: rightRadius,
          borderBottomRightRadius: rightRadius,
        }}
      />
      {/* 시트 여백만큼 양쪽으로 넓혀 타일이 시트 끝까지 굴러간다. 안쪽 여백이 그만큼을 돌려줘 처음 자리는 카드 안이다 */}
      <div
        ref={scroller}
        data-testid={props.testID}
        className="rn-view"
        style={{ overflowX: 'auto', marginLeft: -CARD_EDGE_STRETCH, marginRight: -CARD_EDGE_STRETCH }}
      >
        <View
          className="flex-row self-start"
          style={{ paddingHorizontal: CARD_EDGE_STRETCH + CARD_PADDING, paddingVertical: CARD_PADDING, gap: 4 }}
        >
          {props.children}
        </View>
      </div>
    </View>
  )
}
