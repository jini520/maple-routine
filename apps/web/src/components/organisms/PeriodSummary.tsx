import { formatMesoCompact, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'

/** 재료 한 줄. 금액 칸이 고정 폭(64)이라 자릿수가 달라져도 두 줄의 이름이 흔들리지 않는다. 앱과 같다 */
function SourceRow({ label, amount, sign }: { readonly label: string; readonly amount: number; readonly sign: '+' | '−' }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-11 text-text-muted">{label}</span>
      <span className={`w-16 text-right text-xs font-bold tabular-nums ${sign === '+' ? 'text-rise' : 'text-fall'}`}>{formatMesoSigned(amount, sign)}</span>
    </span>
  )
}

/**
 * 보는 기간의 합계. 앱 가계부의 `PeriodSummary` 와 같다. 답(순수익)이 헤드라인이고 재료(수입 · 지출)가 오른쪽 아래 각주다. 순수익만 부호를
 * 따라 색이 갈리고, 0 이면 부호도 색도 없다. 값은 격자에 넘긴 그 칸들을 접은 것이라 칸의 합과 늘 같다.
 *
 * @example <PeriodSummary incomeMeso={sums.incomeMeso} expenseMeso={sums.expenseMeso} />
 */
export function PeriodSummary({ incomeMeso, expenseMeso }: { readonly incomeMeso: number; readonly expenseMeso: number }) {
  const net = incomeMeso - expenseMeso
  return (
    <section aria-label="기간 합계" className="flex items-end justify-between gap-3 rounded-xl bg-panel px-3.5 py-3">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-11 font-bold tracking-[0.025em] text-text-muted">순수익</span>
        <p className={`flex items-baseline gap-1 text-2xl font-bold tabular-nums ${net > 0 ? 'text-rise' : net < 0 ? 'text-fall' : 'text-text'}`}>
          {net > 0 ? '+' : net < 0 ? '−' : ''}
          {formatMesoCompact(Math.abs(net))}
          {/* 단위 앞에 진짜 공백을 둔다. 여백으로만 띄우면 읽히는 글자가 `N메소` 로 붙는다 */}{' '}
          <span className="text-xs font-normal text-text-muted">메소</span>
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <SourceRow label="수입" amount={incomeMeso} sign="+" />
        <SourceRow label="지출" amount={expenseMeso} sign="−" />
      </div>
    </section>
  )
}
