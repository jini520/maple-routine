'use client'

import type { DayColumn } from '@maple-routine/core/features/cashbook/day-rows'
import { dayRowFacts } from '@maple-routine/core/features/cashbook/day-rows'
import type { DayRow } from '@maple-routine/core/features/cashbook/merged-rows'
import type { EnhancedItem, ManualDayRecord } from '@maple-routine/core/features/cashbook/records'
import { formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { Calendar, ShoppingCart } from 'lucide-react'

import { useFrame } from '../../frame/use-frame'
import { ProfitIcon } from '../atoms/icons'
import { EmptyState } from '../molecules/EmptyState'
import { LedgerRow } from '../molecules/LedgerRow'

type Tone = 'rise' | 'fall'

const TONE = {
  rise: { label: '수입', sign: '+', soft: 'bg-rise-soft', dot: 'bg-rise', ink: 'text-rise', empty: '이 날 수입 기록이 없어요' },
  fall: { label: '지출', sign: '−', soft: 'bg-fall-soft', dot: 'bg-fall', ink: 'text-fall', empty: '이 날 지출 기록이 없어요' },
} as const

/** 열 머리. 색 점 · 이름 · 건수와 그날 합계다. 합계가 0 이면 색 없이 `0` 이다 */
function DayTotalColumn({ tone, amount, count }: { readonly tone: Tone; readonly amount: number; readonly count: number }) {
  const t = TONE[tone]
  return (
    <div className={`flex items-center justify-between rounded-[14px] px-4 py-3 ${t.soft}`}>
      <div className="flex flex-col gap-0.5">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-2 rounded-full ${t.dot}`} />
          <span className="text-xs font-bold text-text">{t.label}</span>
        </span>
        <span className="text-11 text-text-muted tabular-nums">{`${count}건`}</span>
      </div>
      <span className={`text-lg font-bold tabular-nums ${amount === 0 ? 'text-text-muted' : t.ink}`}>{formatMesoSigned(amount, t.sign)}</span>
    </div>
  )
}

/** 좁은 폭의 그날 합계 한 줄에서 한쪽. 앱의 하루 합계와 같이 색 점 · 이름 · 금액이다 */
function DayTotalHalf({ tone, amount }: { readonly tone: Tone; readonly amount: number }) {
  const t = TONE[tone]
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${t.dot}`} />
      <span className="shrink-0 text-xs text-text-muted">{t.label}</span>
      <span className={`ml-auto truncate text-sm font-bold tabular-nums ${amount === 0 ? 'text-text-muted' : t.ink}`}>{formatMesoSigned(amount, t.sign)}</span>
    </span>
  )
}

/** 줄이 없는 열의 안내. 열은 그대로 두어 한쪽이 비어도 수입 | 지출 자리가 흔들리지 않는다 */
function DayColumnEmpty({ tone, hint }: { readonly tone: Tone; readonly hint: string }) {
  const t = TONE[tone]
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-panel py-3 pr-3.5 pl-3">
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${t.soft} ${t.ink}`}>
        {tone === 'rise' ? <ProfitIcon size={16} /> : <ShoppingCart size={16} strokeWidth={2} aria-hidden="true" />}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs font-bold text-text-muted">{t.empty}</span>
        <span className="text-11 text-text-subtle">{hint}</span>
      </span>
    </div>
  )
}

/**
 * 고른 날의 기록. 중간 · 넓은 폭은 수입 | 지출 두 열로 가르고 열마다 머리에 그날 합계를 둔다. 줄은 앱 목록의 차례대로 선다(core
 * `dayColumnsOf`). 좁은 폭은 열 하나가 줄의 이름을 다 못 담아, 앱처럼 합계 한 줄 아래에 수입과 지출이 섞인 한 목록(`rows`)이다. 기록이
 * 없는 날은 빈 안내 하나만 둔다.
 *
 * 펼친 줄은 한 번에 하나이고, 줄의 신원(`key`)은 날짜를 안 들어 날을 바꾸면 받는 쪽이 접는다.
 *
 * @example <LedgerDayColumns label="11월 26일 (목)" columns={dayColumnsOf(records)} rows={mergeDayRows(records)} totals={dayTotalsOf(records)} … />
 */
export function LedgerDayColumns({
  label,
  columns,
  rows,
  totals,
  expandedKey,
  emptyHint,
  onToggle,
  onOpenRecord,
  canOpenRecord,
  onOpenEnhancedItem,
}: {
  readonly label: string
  readonly columns: { readonly income: DayColumn; readonly spend: DayColumn }
  /** 수입과 지출이 앱 목록의 차례로 섞인 줄. 좁은 폭이 쓴다 */
  readonly rows: readonly DayRow[]
  readonly totals: { readonly incomeMeso: number; readonly expenseMeso: number }
  readonly expandedKey: string | null
  /** 빈 열 안내의 둘째 줄. 기록을 더하는 곳을 가리킨다 */
  readonly emptyHint: string
  readonly onToggle: (key: string) => void
  readonly onOpenRecord?: (entry: ManualDayRecord) => void
  /** 고치는 창을 열 수 있는 기록. 줄(`LedgerRow`)에 그대로 넘긴다 */
  readonly canOpenRecord?: (entry: ManualDayRecord) => boolean
  /** 펼친 강화 줄의 장비 칸을 누르면. 줄(`LedgerRow`)에 그대로 넘긴다 */
  readonly onOpenEnhancedItem?: (item: EnhancedItem) => void
}) {
  const phone = useFrame() === 'phone'
  const ledgerRow = (row: DayRow) => {
    const key = dayRowFacts(row).key
    return (
      <LedgerRow
        key={key}
        row={row}
        expanded={expandedKey === key}
        onToggle={() => onToggle(key)}
        onOpenRecord={onOpenRecord}
        canOpenRecord={canOpenRecord}
        onOpenEnhancedItem={onOpenEnhancedItem}
      />
    )
  }
  const heading = <h2 className="px-1 text-sm font-bold text-text">{label}</h2>

  if (phone) {
    return (
      <section aria-label={label} className="flex flex-col gap-2">
        {heading}
        {rows.length === 0 ? (
          <EmptyState icon={Calendar} title="아직 기록이 없어요" description={emptyHint} radius={14} />
        ) : (
          <div className="flex flex-col gap-1.5">
            <div data-day-total className="mb-1 flex gap-3 rounded-[14px] bg-panel px-3.5 py-3">
              <DayTotalHalf tone="rise" amount={totals.incomeMeso} />
              <DayTotalHalf tone="fall" amount={totals.expenseMeso} />
            </div>
            {rows.map(ledgerRow)}
          </div>
        )}
      </section>
    )
  }

  const column = (tone: Tone, data: DayColumn, amount: number) => (
    <section aria-label={TONE[tone].label} className="flex min-w-0 flex-1 flex-col gap-1.5">
      <DayTotalColumn tone={tone} amount={amount} count={data.counted} />
      {data.rows.length === 0 ? (
        <DayColumnEmpty tone={tone} hint={emptyHint} />
      ) : (
        data.rows.map(ledgerRow)
      )}
    </section>
  )
  return (
    <div className="flex flex-col gap-2">
      {heading}
      <div className="flex items-start gap-4 mid:gap-2.5">
        {column('rise', columns.income, totals.incomeMeso)}
        {column('fall', columns.spend, totals.expenseMeso)}
      </div>
    </div>
  )
}
