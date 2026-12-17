import type { StatsTotals } from '@maple-routine/core/features/stats/aggregate'
import { formatMesoNet, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'

import { StatsSection } from '../molecules/StatsSection'

/** 부호의 색. 0 은 수입도 지출도 아니라 본문 색이다 */
function netTone(meso: number): string {
  return meso > 0 ? 'text-rise' : meso < 0 ? 'text-fall' : 'text-text'
}

/**
 * 통계 1줄의 순수익 카드. 앱 순수익 카드와 같은 값을 전체 폭에 놓는다. 왼쪽이 순수익, 오른쪽이 수입 · 지출이다.
 *
 * @example <StatsNetCard totals={totalsBetween(days, ranges.current)} />
 */
export function StatsNetCard({ totals }: { readonly totals: StatsTotals }) {
  return (
    <StatsSection title="순수익">
      <div className="flex items-end justify-between gap-3">
        <p className="flex min-w-0 items-baseline gap-1">
          <span className={`text-2xl font-bold ${netTone(totals.netMeso)} tabular-nums`}>{formatMesoNet(totals.netMeso)}</span>
          <span className="text-xs text-text-muted">메소</span>
        </p>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <p className="flex items-baseline gap-1.5">
            <span className="text-11 text-text-muted">수입</span>
            <span className="w-16 text-right text-xs font-bold text-rise tabular-nums">{formatMesoSigned(totals.incomeMeso, '+')}</span>
          </p>
          <p className="flex items-baseline gap-1.5">
            <span className="text-11 text-text-muted">지출</span>
            <span className="w-16 text-right text-xs font-bold text-fall tabular-nums">{formatMesoSigned(totals.expenseMeso, '−')}</span>
          </p>
        </div>
      </div>
    </StatsSection>
  )
}
