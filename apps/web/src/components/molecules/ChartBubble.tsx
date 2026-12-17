'use client'

import type { ChartBubblePlacement } from '@maple-routine/core/lib/stats/chart-bubble'
import { CARET_HEIGHT, CARET_OVERLAP, CARET_WIDTH } from '@maple-routine/core/lib/popover-anchor'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** 변마다 상자 밖을 가리키는 꼬리 모양. 끝만 둥근 삼각형이고 팝오버 꼬리와 같은 모양이다 */
const CARET_PATH = {
  bottom: `M0 0 L4.7 5.7 Q6 7.3 7.3 5.7 L${CARET_WIDTH} 0 Z`,
  left: `M${CARET_HEIGHT} 0 L1.3 4.7 Q-0.3 6 1.3 7.3 L${CARET_HEIGHT} ${CARET_WIDTH} Z`,
  right: `M0 0 L5.7 4.7 Q7.3 6 5.7 7.3 L0 ${CARET_WIDTH} Z`,
} as const

/**
 * 통계 차트의 말풍선. 팝오버와 같은 `popover` 판 · 그림자 한 겹이고 꼬리가 막대 · 점 쪽 변에 붙는다. 자리는 core `trendBubbleAt` ·
 * `pointBubbleAt` 이 낸다. 크기를 알아야 자리를 정할 수 있어서, 처음 한 번은 보이지 않게 그려 크기를 알린다.
 *
 * @example <ChartBubble placement={bubble} measured={size !== null} onMeasure={setSize}>…</ChartBubble>
 */
export function ChartBubble({
  placement,
  measured,
  onMeasure,
  children,
}: {
  readonly placement: ChartBubblePlacement
  /** 크기를 이미 알렸나. 모르면 보이지 않게 선다 */
  readonly measured: boolean
  readonly onMeasure: (size: { readonly width: number; readonly height: number }) => void
  readonly children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const last = useRef('')
  // 글자가 바뀌면(다른 막대) 크기도 바뀌어 다시 잰다. 같은 크기는 다시 알리지 않는다. 알릴 때마다 부모가 다시 그려 끝없이 돈다.
  useLayoutEffect(() => {
    const element = box.current
    if (element === null) return
    const size = { width: element.offsetWidth, height: element.offsetHeight }
    const key = `${size.width}x${size.height}`
    if (key === last.current && measured) return
    last.current = key
    onMeasure(size)
  })
  const { caret } = placement
  const vertical = caret.edge !== 'bottom'
  const outside = CARET_OVERLAP - CARET_HEIGHT
  return (
    <div
      ref={box}
      aria-live="polite"
      className="pointer-events-none absolute z-10 flex flex-col rounded-[10px] bg-popover px-2 py-1 whitespace-nowrap drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)]"
      style={{ left: placement.left, top: placement.top, visibility: measured ? undefined : 'hidden' }}
    >
      <svg
        aria-hidden="true"
        width={vertical ? CARET_HEIGHT : CARET_WIDTH}
        height={vertical ? CARET_WIDTH : CARET_HEIGHT}
        className="absolute fill-popover"
        style={caret.edge === 'bottom' ? { left: caret.left, bottom: outside } : { top: caret.top, [caret.edge]: outside }}
      >
        <path d={CARET_PATH[caret.edge]} />
      </svg>
      {children}
    </div>
  )
}
