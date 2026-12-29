'use client'

import type { CategoryTotal } from '@maple-routine/core/features/stats/aggregate'
import { categorySlices, type CategorySlice } from '@maple-routine/core/features/stats/slices'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'
import { CATEGORY_DONUT_BASE, categoryDonutBox, categoryDonutLayout, categoryDonutScaleForHeight, type CategoryDonutBox } from '@maple-routine/core/lib/stats/category-donut'
import { arcPath } from '@maple-routine/core/lib/today/semi-donut'
import { useRef, useState, type RefObject } from 'react'

import { useFrame } from '../../frame/use-frame'
import { useElementWidth } from '../../lib/use-element-width'
import { AnchoredPopover } from '../molecules/AnchoredPopover'
import { StatsSection } from '../molecules/StatsSection'

/** 구간마다의 가장 큰 배율. 넓은 폭은 줄 높이를 지키는 높이 143 이고, 나머지는 추이 그래프와 같은 높이 190 이다 */
const MAX_SCALE = {
  wide: categoryDonutScaleForHeight(143),
  mid: categoryDonutScaleForHeight(190),
  phone: categoryDonutScaleForHeight(190),
} as const
/** 시안의 카드 안쪽 폭. 재기 전 첫 그림이 쓴다 */
const DONUT_WIDTH = 357

/**
 * 카드 안쪽 폭에 맞춘 도넛의 크기를 내는 훅. 바깥 글자까지 카드 안에 들도록 앱처럼 폭에서 배율을 내고, 구간의 가장 큰 배율에서 멈춘다.
 * 폭을 붙은 뒤에 재므로 도넛과 함께 생기는 부품에서 부른다.
 *
 * @example const [donut, box] = useDonutBox()
 */
export function useDonutBox(): [RefObject<HTMLDivElement | null>, CategoryDonutBox] {
  const [ref, width] = useElementWidth<HTMLDivElement>(DONUT_WIDTH)
  return [ref, categoryDonutBox(Math.min(MAX_SCALE[useFrame()], width / CATEGORY_DONUT_BASE.width))]
}

/** 조각 색. 앱 통계 도넛과 같은 명도 단계이고 묶은 조각은 거의 회색이다 */
function sliceColor(side: 'income' | 'expense', slice: CategorySlice): string {
  return `var(--color-stats-slice-${side === 'income' ? 'rise' : 'fall'}-${slice.rest ? 'rest' : slice.step})`
}

/**
 * 통계의 수입 내역 · 지출 내역 카드. 앱 카드와 같은 조각 · 글자 자리로 반원 도넛을 그린다. 넓은 조각은 안에 흰 글자, 좁은 조각은 오른쪽에
 * 선으로 이어 적는다. 하위 줄이 있는 조각(`그 외` · 사냥 · 버프 등)은 조각이나 글자를 누르면 그 글자 아래에 세부 줄 팝오버가 뜬다.
 *
 * @example <StatsCategoryCard title="수입 내역" side="income" items={incomeItems} />
 */
export function StatsCategoryCard({
  title,
  side,
  items,
}: {
  readonly title: string
  readonly side: 'income' | 'expense'
  readonly items: readonly CategoryTotal[]
}) {
  const label = side === 'income' ? '수입' : '지출'
  const total = items.reduce((sum, item) => sum + item.meso, 0)

  if (items.length === 0 || total <= 0) {
    return (
      <StatsSection title={title}>
        <p className="py-6 text-center text-xs text-text-muted">{`이 기간의 ${label} 기록이 없어요`}</p>
      </StatsSection>
    )
  }

  return (
    <StatsSection title={title}>
      <CategoryDonut side={side} label={label} items={items} total={total} />
    </StatsSection>
  )
}

/** 반원 도넛과 그 글자 · 세부 줄 팝오버. 기록이 없는 기간에는 생기지 않는다 */
function CategoryDonut({
  side,
  label,
  items,
  total,
}: {
  readonly side: 'income' | 'expense'
  readonly label: string
  readonly items: readonly CategoryTotal[]
  readonly total: number
}) {
  /** 팝오버를 연 조각과 그때의 항목 목록 · 글자 자리 · 그림 자리. 기간이 바뀌어 목록이 달라지면 저절로 닫힌다 */
  const [open, setOpen] = useState<{ items: readonly CategoryTotal[]; key: string; rect: DOMRect; bounds: DOMRect | undefined } | null>(null)
  /** 조각 key → 그 글자. 조각을 눌러도 팝오버는 같은 조각의 글자에 붙는다 */
  const labels = useRef(new Map<string, HTMLButtonElement>())
  /**
   * 바깥 누르기를 가를 자리. 그림 전체라 조각을 다시 눌러 닫을 때 바깥 누르기로 먼저 닫히지 않는다. 팝오버도 이 폭 안에 가둔다. 바깥 글자는
   * 그림 오른쪽 끝에 붙어 있어 글자 가운데에 맞추면 판이 카드 밖으로 나간다.
   */
  const [donut, box] = useDonutBox()

  const tone = side === 'income' ? 'text-rise' : 'text-fall'
  const slices = categorySlices(items)
  const openKey = open !== null && open.items === items ? open.key : null
  const opened = slices.find((slice) => slice.key === openKey) ?? null
  const { drawn, inside, outside } = categoryDonutLayout(slices, box)
  const percent = (meso: number) => `${Math.round((meso / total) * 100)}%`

  function toggle(key: string): void {
    if (openKey === key) {
      setOpen(null)
      return
    }
    const element = labels.current.get(key)
    if (element !== undefined) setOpen({ items, key, rect: element.getBoundingClientRect(), bounds: donut.current?.getBoundingClientRect() })
  }

  function labelBody(slice: CategorySlice, isInside: boolean) {
    const name = slice.details.length > 0 ? `${slice.name} ›` : slice.name
    const body = isInside ? (
      <>
        <span className="text-10">{name}</span>
        <span className="text-10 tabular-nums">{percent(slice.meso)}</span>
        <span className="text-10 font-bold tabular-nums">{formatMesoCompact(slice.meso)}</span>
      </>
    ) : (
      <>
        <span className="text-10 text-text">{name}</span>
        <span className="text-10 text-text-muted tabular-nums">{`${percent(slice.meso)} · ${formatMesoCompact(slice.meso)}`}</span>
      </>
    )
    const layout = `flex flex-col ${isInside ? 'items-center text-white' : 'items-start'}`
    if (slice.details.length === 0) return <span className={layout}>{body}</span>
    return (
      <button
        type="button"
        ref={(element) => {
          if (element === null) labels.current.delete(slice.key)
          else labels.current.set(slice.key, element)
        }}
        aria-label={`${slice.name} 세부 항목`}
        aria-expanded={openKey === slice.key}
        onClick={() => toggle(slice.key)}
        className={`${layout} text-left`}
      >
        {body}
      </button>
    )
  }

  return (
    <>
      <div ref={donut} className="relative" style={{ height: box.height }}>
        <svg aria-hidden="true" width="100%" height={box.height} className="absolute inset-0 overflow-visible">
          {drawn.map(({ slice, from, to, cut, corner }) => (
            <path
              key={slice.key}
              d={arcPath(box.cx, box.cy, box.outer - corner, box.inner + corner, from, to, cut)}
              fill={sliceColor(side, slice)}
              stroke={sliceColor(side, slice)}
              strokeWidth={corner * 2}
              strokeLinejoin="round"
              onClick={slice.details.length > 0 ? () => toggle(slice.key) : undefined}
              className={slice.details.length > 0 ? 'cursor-maple-link' : undefined}
            />
          ))}
          {outside.map((part) => (
            <polyline key={`leader-${part.slice.key}`} points={part.leader} fill="none" strokeWidth={1} className="stroke-text-subtle" />
          ))}
        </svg>

        {inside.map(({ slice, x, y }) => (
          <div key={`label-${slice.key}`} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: x, top: y }}>
            {labelBody(slice, true)}
          </div>
        ))}
        {outside.map((part) => (
          <div key={`label-${part.slice.key}`} className="absolute whitespace-nowrap" style={{ left: part.left, top: part.top }}>
            {labelBody(part.slice, false)}
          </div>
        ))}

        <p className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center" style={{ left: box.cx, top: box.cy - 34 }}>
          <span className="text-11 font-bold text-text-muted">{label}</span>
          <span className={`text-lg font-bold ${tone} tabular-nums`}>{formatMesoCompact(total)}</span>
        </p>
      </div>

      {opened === null || open === null ? null : (
        <AnchoredPopover
          anchor={donut}
          anchorRect={open.rect}
          bounds={open.bounds}
          label={opened.name}
          onClose={() => setOpen(null)}
          className="flex w-[170px] flex-col gap-1.5 rounded-[12px] p-3"
        >
          <span className="text-11 font-bold text-text-muted">{opened.name}</span>
          {opened.details.map((item) => (
            <p key={item.key} className="flex items-center justify-between gap-3">
              <span className="text-10 text-text">{item.name}</span>
              <span className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-10 text-text-muted">{percent(item.meso)}</span>
                <span className={`text-10 font-bold ${tone}`}>{formatMesoCompact(item.meso)}</span>
              </span>
            </p>
          ))}
        </AnchoredPopover>
      )}
    </>
  )
}
