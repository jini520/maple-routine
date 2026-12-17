import { buildCalendarMonth, monthIncomeMax, type CalendarAmounts } from '@maple-routine/core/lib/calendar'

import type { Cards } from '../../card'
import { CalendarGrid } from '../../parts/molecules/CalendarGrid'

/** 데모 달. 오늘에 기대지 않게 달과 날을 박아 둔다 */
const MONTH = buildCalendarMonth('2025-11')
/** Figma 의 달력 격자에 적은 날마다의 수입 · 지출 */
const AMOUNTS: CalendarAmounts = {
  '2025-11-24': { incomeMeso: 120_000_000, expenseMeso: 0 },
  '2025-11-25': { incomeMeso: 34_000_000, expenseMeso: 1_200_000 },
  '2025-11-26': { incomeMeso: 0, expenseMeso: 50_000 },
  '2025-11-27': { incomeMeso: 8_500_000, expenseMeso: 0 },
  '2025-11-29': { incomeMeso: 21_000_000, expenseMeso: 0 },
}

export const cards: Cards = {
  CalendarGrid: {
    height: 160,
    render: () => (
      <div className="flex w-[336px] flex-col">
        <CalendarGrid
          weeks={MONTH.slice(-2)}
          selectedDateKey="2025-11-24"
          todayDateKey="2025-11-25"
          amounts={AMOUNTS}
          onSelectDate={() => undefined}
          incomeMax={monthIncomeMax(MONTH, AMOUNTS)}
        />
      </div>
    ),
  },
}
