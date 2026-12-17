import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'
import type { ChartBubblePlacement } from '@maple-routine/core/lib/stats/chart-bubble'
import { statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'

import { ChartBubble } from '../../../src/components/molecules/ChartBubble'
import type { Cards } from '../../card'
import { DEMO_DROP_PRICES } from '../../demo'

const noop = () => undefined
const NOW = new Date('2026-12-08T12:00:00+09:00')

const PLACEMENTS: readonly ChartBubblePlacement[] = [
  { left: 0, top: 24, caret: { edge: 'bottom', left: 30 } },
  { left: 200, top: 24, caret: { edge: 'left', top: 8 } },
  { left: 400, top: 24, caret: { edge: 'right', top: 8 } },
]

export const cards = {
  ChartBubble: {
    height: 120,
    render: () => {
      const title = statsPeriodTitle('weekly', getCurrentBossProfitPeriod('weekly', NOW).periodKey)
      return (
        <div className="relative h-[80px] w-[560px]">
          {PLACEMENTS.map((placement) => (
            <ChartBubble key={placement.caret.edge} placement={placement} measured onMeasure={noop}>
              <span className="text-10 text-text-muted">{title}</span>
              <span className="text-10 font-bold text-rise tabular-nums">{`수입 ${formatMesoCompact(DEMO_DROP_PRICES.oath_of_death)}`}</span>
            </ChartBubble>
          ))}
        </div>
      )
    },
  },
} satisfies Cards
