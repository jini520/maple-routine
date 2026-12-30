/**
 * 수입 내역 · 지출 내역 섹션의 브라우저 판. 분류별 합계를 반원 도넛으로 그린다.
 *
 * 넷까지 조각이 되고 나머지는 `그 외` 한 조각이다(남는 것이 하나면 묶지 않는다). 넓은 조각은 안에, 좁은 조각은 반원 오른쪽에 선으로 이어
 * 적는다. `그 외` 와 분류 여럿을 품은 조각(사냥 · 버프)은 누르면 세부 줄이 그 조각의 라벨 아래 팝오버로 뜬다.
 *
 * 앱의 반원은 화면에 들어오면 왼쪽부터 쓸려 나오고, 브라우저 판은 다 쓸린 모양이다. 앱의 팝오버는 화면 전체를 덮는 창이라 브라우저 판은
 * 화면이 `CategoryPopover` 를 화면 상자에 띄운다. 연 조각의 라벨은 화면이 그 자리를 재도록 `data-popover-anchor` 를 단다
 */
import type { ComponentProps } from 'react'

import type { CategoryTotal } from '@maple-routine/core/features/stats/aggregate'
import { categorySlices, type CategorySlice } from '@maple-routine/core/features/stats/slices'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'
import { CATEGORY_DONUT_BASE, categoryDonutBox, categoryDonutLayout, categoryDonutScaleForHeight } from '@maple-routine/core/lib/stats/category-donut'
import { restSliceColor, SLICE_LABEL_INK, sliceColor } from '@maple-routine/core/lib/stats/slice-steps'
import { arcPath } from '@maple-routine/core/lib/today/semi-donut'

import type { CategorySection as AppCategorySection } from '../../../src/app/stats/CategorySection'
import { donutMaxHeight } from '../../../src/app/stats/stats-layout'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { useDesignLayout } from '../../device'
import { View, joinClass } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { AnchoredPopover } from '../../parts/molecules/Popover'
import { useThemeAppearance } from '../../theme'
import { StatsSection, useBoxSize } from './StatsSection'

/** 화면이 팝오버를 띄울 때 재는 표식. 한 장면에 연 조각은 하나다 */
export const POPOVER_ANCHOR_ATTRIBUTE = 'data-popover-anchor'

function noop(): void {}

/** 수입 · 지출 쪽의 이름 · 글자 색 */
function sideOf(side: 'income' | 'expense'): { label: string; tone: string } {
  return side === 'income' ? { label: '수입', tone: 'text-rise-ink' } : { label: '지출', tone: 'text-fall-ink' }
}

function totalOf(items: readonly CategoryTotal[]): number {
  return items.reduce((sum, item) => sum + item.meso, 0)
}

/** 다 쓸린 조각의 경로. 안쪽 호에서 양 끝이 엇갈리면 틈보다 좁은 조각이라 그리지 않는다 */
function slicePath(input: { cx: number; cy: number; outer: number; inner: number; from: number; to: number; cut: { from: number; to: number } }): string {
  const { cx, cy, outer, inner, from, to, cut } = input
  const left = to - from - Math.asin(cut.from / inner) - Math.asin(cut.to / inner)
  return left <= 0 ? 'M0 0' : arcPath(cx, cy, outer, inner, from, to, cut)
}

/**
 * 세부 줄 팝오버. 연 조각의 하위 분류마다 이름 · 몫 · 금액이 한 줄이다
 * @example <CategoryPopover side="income" items={incomeItems} openKey="boss_drop" anchor={anchor} />
 */
export function CategoryPopover(props: {
  readonly side: 'income' | 'expense'
  readonly items: readonly CategoryTotal[]
  readonly openKey: string
  readonly anchor: PopoverAnchorRect | null
}): React.JSX.Element | null {
  const opened = categorySlices(props.items).find((slice) => slice.key === props.openKey) ?? null
  if (opened === null) return null
  const total = totalOf(props.items)
  const { tone } = sideOf(props.side)
  const percent = (meso: number): string => `${Math.round((meso / total) * 100)}%`
  return (
    <AnchoredPopover
      testID="stats-category-popover"
      ariaLabel={opened.name}
      closeLabel="세부 항목 닫기"
      anchor={props.anchor}
      onClose={noop}
      className="gap-1.5 p-3"
    >
      <Text className="text-11 font-bold tracking-wide text-text-muted">{opened.name}</Text>
      {opened.details.map((item) => (
        <View key={item.key} className="flex-row items-center justify-between gap-3">
          <Text className="text-10 text-text">{item.name}</Text>
          <View className="flex-row items-baseline gap-1.5">
            <Text className="text-10 text-text-muted" style={TABULAR_NUMS}>
              {percent(item.meso)}
            </Text>
            <Text className={`text-10 font-bold ${tone}`} style={TABULAR_NUMS}>
              {formatMesoCompact(item.meso)}
            </Text>
          </View>
        </View>
      ))}
    </AnchoredPopover>
  )
}

export function CategorySection(
  props: ComponentProps<typeof AppCategorySection> & {
    /** 세부 팝오버를 연 조각의 key. 팝오버는 화면이 띄운다 */
    readonly openKey?: string
  },
): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const maxHeight = donutMaxHeight(useDesignLayout())
  const [chartRef, chart] = useBoxSize()
  const width = chart?.width ?? CATEGORY_DONUT_BASE.width

  const { label, tone } = sideOf(props.side)
  const color = props.side === 'income' ? definition.riseInk : definition.fallInk
  const total = totalOf(props.items)

  if (props.items.length === 0 || total <= 0) {
    return (
      <StatsSection title={props.title} testID={`stats-category-${props.side}`}>
        <Text className="py-6 text-center text-xs text-text-muted">{`이 기간의 ${label} 기록이 없어요`}</Text>
      </StatsSection>
    )
  }

  const slices = categorySlices(props.items)
  const box = categoryDonutBox(
    Math.min(width / CATEGORY_DONUT_BASE.width, maxHeight === undefined ? Infinity : categoryDonutScaleForHeight(maxHeight)),
  )
  const { cx, cy, outer, inner, height } = box
  const { drawn, inside, outside } = categoryDonutLayout(slices, box)

  const percent = (meso: number): string => `${Math.round((meso / total) * 100)}%`

  function labelText(slice: CategorySlice, isInside: boolean, ink: string): React.JSX.Element {
    const body = (
      <>
        <Text className={`text-10 ${isInside ? '' : 'text-text'}`} style={isInside ? { color: ink } : undefined}>
          {slice.details.length > 0 ? `${slice.name} ›` : slice.name}
        </Text>
        {isInside ? (
          <>
            <Text className="text-10" style={[TABULAR_NUMS, { color: ink }]}>
              {percent(slice.meso)}
            </Text>
            <Text className="text-10 font-bold" style={[TABULAR_NUMS, { color: ink }]}>
              {formatMesoCompact(slice.meso)}
            </Text>
          </>
        ) : (
          <Text className="text-10 text-text-muted" style={TABULAR_NUMS}>
            <Text>{percent(slice.meso)}</Text>
            {' · '}
            <Text>{formatMesoCompact(slice.meso)}</Text>
          </Text>
        )}
      </>
    )
    const open = props.openKey === slice.key
    return slice.details.length > 0 ? (
      <div
        className={joinClass('rn-view', isInside ? 'items-center' : '')}
        role="button"
        aria-label={`${slice.name} 세부 항목`}
        aria-expanded={open}
        {...(open ? { [POPOVER_ANCHOR_ATTRIBUTE]: '' } : {})}
      >
        {body}
      </div>
    ) : (
      body
    )
  }

  return (
    <StatsSection title={props.title} testID={`stats-category-${props.side}`}>
      <div ref={chartRef} className="rn-view" style={{ height }}>
        <svg width={width} height={height}>
          {drawn.map(({ slice, from, to, cut, corner }) => {
            const fill = slice.rest ? restSliceColor(color) : sliceColor(color, slice.step)
            return (
              <path
                key={slice.key}
                d={slicePath({ cx, cy, outer: outer - corner, inner: inner + corner, from, to, cut })}
                fill={fill}
                stroke={fill}
                strokeWidth={corner * 2}
                strokeLinejoin="round"
              />
            )
          })}
          {outside.map((part) => (
            <polyline key={`leader-${part.slice.key}`} points={part.leader} fill="none" stroke={definition.textDisabled} strokeWidth={1} />
          ))}
        </svg>

        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
          {inside.map(({ slice, x, y }) => (
            <View
              key={`label-${slice.key}`}
              testID={`stats-category-label-${slice.key}`}
              className="absolute items-center"
              style={{ left: x, top: y, transform: [{ translateX: '-50%' }, { translateY: '-50%' }] }}
            >
              {labelText(slice, true, SLICE_LABEL_INK)}
            </View>
          ))}
          {outside.map((part) => (
            <View
              key={`label-${part.slice.key}`}
              testID={`stats-category-label-${part.slice.key}`}
              className="absolute"
              // 상자 오른쪽 끝에 가까우면 브라우저가 글자를 접어 태블릿에서는 폭을 글자에 맞춘다
              style={{ left: part.left, top: part.top, width: maxHeight === undefined ? undefined : 'max-content' }}
            >
              {labelText(part.slice, false, definition.text)}
            </View>
          ))}

          <View className="absolute items-center" style={{ left: cx, top: cy - 34, transform: [{ translateX: '-50%' }] }}>
            <Text className="text-11 font-bold text-text-muted">{label}</Text>
            <Text testID="stats-category-total" className={`text-lg font-bold ${tone}`} style={TABULAR_NUMS}>
              {formatMesoCompact(total)}
            </Text>
          </View>
        </View>
      </div>
    </StatsSection>
  )
}
