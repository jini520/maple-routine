'use client'

import { categorySlices } from '@maple-routine/core/features/stats/slices'
import type { WeeklyIncomeView } from '@maple-routine/core/features/today/view-model'
import {
  WEEKLY_INCOME_MODES,
  WEEKLY_INCOME_RANK_LABELS,
  weeklyIncomeRanks,
  weeklyIncomeValue,
  type WeeklyIncomeMode,
} from '@maple-routine/core/features/today/weekly-income'
import { formatMesoCompact, formatMesoNet, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { semiDonutGeometry } from '@maple-routine/core/lib/today/semi-donut'
import { useState } from 'react'

import { CharacterFace } from '../molecules/CharacterFace'
import { Segment } from '../molecules/Segment'
import { WidgetPanel } from '../molecules/WidgetPanel'

const DONUT = { width: 240, thickness: 42, corner: 5, gap: 3 } as const
const RISE = 'var(--color-rise)'
const FALL = 'var(--color-fall)'

interface Slice {
  readonly key: string
  readonly name: string
  readonly meso: number
  readonly color: string
  /** 범례 금액 */
  readonly amount: string
  /** 범례 금액 색. 없으면 글자색이다 */
  readonly ink?: string
}

/** 분류 조각. 색은 통계 도넛과 같은 명도 단계(`--color-stats-slice-*`)다 */
function categoryLegend(view: WeeklyIncomeView, income: boolean): Slice[] {
  const tone = income ? 'rise' : 'fall'
  return categorySlices(income ? view.income : view.expense).map((slice) => ({
    key: slice.key,
    name: slice.name,
    meso: slice.meso,
    color: `var(--color-stats-slice-${tone}-${slice.rest ? 'rest' : slice.step})`,
    amount: formatMesoCompact(slice.meso),
  }))
}

function slicesOf(view: WeeklyIncomeView, mode: WeeklyIncomeMode): Slice[] {
  if (mode !== '순수익') return categoryLegend(view, mode === '수입')
  const { totals } = view
  return [
    { key: 'income', name: '수입', meso: totals.incomeMeso, color: RISE, amount: formatMesoSigned(totals.incomeMeso, '+'), ink: RISE },
    { key: 'expense', name: '지출', meso: totals.expenseMeso, color: FALL, amount: formatMesoSigned(totals.expenseMeso, '−'), ink: FALL },
  ]
}

function signColor(meso: number): string {
  return meso > 0 ? RISE : meso < 0 ? FALL : 'var(--color-text)'
}

function centerOf(view: WeeklyIncomeView, mode: WeeklyIncomeMode): { text: string; color: string } {
  const { totals } = view
  if (mode === '순수익') return { text: formatMesoNet(totals.netMeso), color: signColor(totals.netMeso) }
  if (mode === '수입') return { text: formatMesoSigned(totals.incomeMeso, '+'), color: RISE }
  return { text: formatMesoSigned(totals.expenseMeso, '−'), color: FALL }
}

/** 모서리가 둥근 반원 도넛. 같은 색의 `corner × 2` 굵기 선을 둘러 모서리를 둥글게 한다. 조각이 없으면 빈 트랙이다 */
function SemiDonut({ slices, label, center }: { readonly slices: readonly Slice[]; readonly label: string; readonly center: { text: string; color: string } | null }) {
  const shape = semiDonutGeometry(
    slices.map((slice) => slice.meso),
    DONUT,
  )
  const drawn = slices.flatMap((slice, index) => {
    const d = shape.paths[index]
    return d === undefined || d === '' ? [] : [{ slice, d, strokeWidth: shape.strokeWidths[index] }]
  })
  return (
    <div className="relative" style={{ width: DONUT.width, height: shape.height }}>
      <svg aria-hidden="true" width={DONUT.width} height={shape.height} viewBox={`0 0 ${DONUT.width} ${shape.height}`}>
        {drawn.length === 0 ? (
          <path d={shape.track} strokeWidth={DONUT.corner * 2} strokeLinejoin="round" className="fill-hover stroke-hover" />
        ) : (
          drawn.map(({ slice, d, strokeWidth }) => (
            <path key={slice.key} d={d} fill={slice.color} stroke={slice.color} strokeWidth={strokeWidth} strokeLinejoin="round" />
          ))
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className="text-xs text-text-muted">{label}</span>
        {center === null ? null : (
          <span className="text-lg font-bold tabular-nums" style={{ color: center.color }}>
            {center.text}
          </span>
        )}
      </div>
    </div>
  )
}

/**
 * 이번 주 수입. `순수익` · `수입` · `지출` 세그먼트가 반원 도넛 · 범례 · 캐릭터 상위 셋을 함께 바꾼다. 값과 순위는 앱 위젯과 같은 core
 * 함수가 낸다. 기록을 읽는 동안은 숫자 없이 빈 반원이다.
 *
 * @example <WeeklyIncomeWidget view={view.weeklyIncome} />
 */
export function WeeklyIncomeWidget({ view, className }: { readonly view: WeeklyIncomeView; readonly className?: string }) {
  const [mode, setMode] = useState<WeeklyIncomeMode>('순수익')
  const slices = slicesOf(view, mode)
  const empty = view.income.length === 0 && view.expense.length === 0
  const ranks = view.loading ? [] : weeklyIncomeRanks(view.characters, mode)
  return (
    <WidgetPanel
      title="이번 주 수입"
      className={className}
      trailing={<Segment label="이번 주 수입 보기" options={WEEKLY_INCOME_MODES} selected={mode} onSelect={setMode} />}
    >
      <div className="flex gap-[22px]">
        <div className="flex w-[260px] shrink-0 flex-col items-center gap-3.5">
          <SemiDonut slices={view.loading ? [] : slices} label={mode} center={view.loading ? null : centerOf(view, mode)} />
          {view.loading ? null : empty ? (
            <p className="text-xs text-text-muted">아직 이번 주 기록이 없습니다</p>
          ) : (
            <ul className="flex w-full flex-col gap-[5px]">
              {slices
                .filter((slice) => slice.meso > 0)
                .map((slice) => (
                  <li key={slice.key} className="flex items-center gap-1.5">
                    <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: slice.color }} />
                    <span className="min-w-0 flex-1 truncate text-xs text-text-muted">{slice.name}</span>
                    <span className="text-sm font-bold text-text tabular-nums" style={slice.ink === undefined ? undefined : { color: slice.ink }}>
                      {slice.amount}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
        <ol className="flex min-w-0 flex-1 flex-col gap-1.5">
          {ranks.map((character, index) => {
            const value = weeklyIncomeValue(character, mode)
            const amount = mode === '순수익' ? formatMesoNet(value) : formatMesoSigned(value, mode === '수입' ? '+' : '−')
            const ink = mode === '수입' ? RISE : mode === '지출' ? FALL : value >= 0 ? RISE : FALL
            return (
              <li key={character.key} className="flex items-center gap-[11px] rounded-2xl bg-field py-1.5 pr-3.5 pl-[13px]">
                <span className={`w-7 shrink-0 text-sm font-bold ${index === 0 ? 'text-text' : 'text-text-muted'}`}>{WEEKLY_INCOME_RANK_LABELS[index]}</span>
                <CharacterFace imageUrl={character.imageUrl} name={character.name} size={44} overFrame mirrored />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-text">{character.name}</span>
                <span className="shrink-0 text-sm font-bold tabular-nums" style={{ color: ink }}>
                  {amount}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </WidgetPanel>
  )
}
