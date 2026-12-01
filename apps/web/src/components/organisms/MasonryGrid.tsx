'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { placeMasonry } from '../../lib/masonry'

/** 격자에 놓을 카드 */
export interface MasonryItem {
  readonly key: string
  readonly span: 1 | 2
  /** 재기 전의 어림 높이. 처음 그림과 정적 렌더가 이 값으로 선다 */
  readonly estimate: number
  /** 카드. 받는 열 수는 좁은 화면에서 줄어든 실제 열 수다 */
  readonly render: (span: number) => ReactNode
}

const COLUMN_GAP = 20
const ROW_GAP = 16

/** 본문 폭에 맞춘 열 수. 넓은 화면은 시안의 세 열이고, 좁아지면 카드가 줄지 않게 열을 줄인다 */
function columnsAt(width: number): number {
  if (width >= 1000) return 3
  if (width >= 640) return 2
  return 1
}

/** 열 칸 폭과 간격으로 낸 CSS 길이. 퍼센트라 열 폭을 재기 전에도 자리가 맞다 */
function track(columns: number, count: number, offset: number): string {
  const share = `(100% - ${COLUMN_GAP * (columns - 1)}px) / ${columns}`
  return `calc(${share} * ${count} + ${COLUMN_GAP * offset}px)`
}

/**
 * 카드 벽돌 격자. 세 열에 카드를 차례대로, 가장 짧은 열부터 쌓는다. 카드는 한 열이나 두 열을 차지한다. 카드마다 높이가 달라 줄을 맞추면
 * 짧은 카드 아래에 빈 칸이 남기 때문이다.
 *
 * 높이는 카드를 그린 뒤 재어 다시 놓는다. 재기 전에는 어림 높이로 선다.
 *
 * @example <MasonryGrid items={characters.map((c) => ({ key: c.ocid, span: 1, estimate: 300, render: (span) => <Card span={span} … /> }))} />
 */
export function MasonryGrid({ items }: { readonly items: readonly MasonryItem[] }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef(new Map<string, HTMLDivElement>())
  const [columns, setColumns] = useState(3)
  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({})
  // 카드가 바뀔 때만 다시 붙인다. 목록 배열은 그릴 때마다 새로 만들어져 배열로 걸면 그릴 때마다 관찰을 다시 건다.
  const itemKeys = items.map((item) => item.key).join('\n')

  useLayoutEffect(() => {
    const container = containerRef.current
    if (container === null) return
    const measure = () => {
      setColumns(columnsAt(container.clientWidth))
      const next: Record<string, number> = {}
      for (const [key, element] of itemRefs.current) next[key] = element.offsetHeight
      setHeights((current) => {
        const same = Object.keys(current).length === Object.keys(next).length && Object.keys(next).every((key) => current[key] === next[key])
        return same ? current : next
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    for (const element of itemRefs.current.values()) observer.observe(element)
    return () => observer.disconnect()
  }, [itemKeys])

  const { placements, height } = placeMasonry(
    items.map((item) => ({ span: item.span, height: heights[item.key] ?? item.estimate })),
    columns,
    ROW_GAP,
  )

  return (
    <div ref={containerRef} className="relative w-full" style={{ height }}>
      {items.map((item, index) => {
        const placement = placements[index]
        return (
          <div
            key={item.key}
            ref={(element) => {
              if (element === null) itemRefs.current.delete(item.key)
              else itemRefs.current.set(item.key, element)
            }}
            className="absolute"
            style={{
              top: placement.top,
              left: track(columns, placement.column, placement.column),
              width: track(columns, placement.span, placement.span - 1),
            }}
          >
            {item.render(placement.span)}
          </div>
        )
      })}
    </div>
  )
}
