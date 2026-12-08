import {
  formatBossProfitPeriodLabel,
  getCurrentBossProfitPeriod,
  getWeeklyPeriodKeysInMonth,
} from '@maple-routine/core/lib/boss/boss-profit-period'

import { PeriodStepper } from '../../../src/components/molecules/PeriodStepper'
import type { Cards } from '../../card'

const noop = () => undefined

/** 기간 이름이 날마다 바뀌지 않게 고정한 카드의 오늘 */
const NOW = new Date('2026-12-08T12:00:00+09:00')

export const cards = {
  PeriodStepper: {
    height: 160,
    render: () => {
      const week = formatBossProfitPeriodLabel('weekly', getCurrentBossProfitPeriod('weekly', NOW).periodKey, NOW)
      const lastYearKey = getWeeklyPeriodKeysInMonth('2025-12')[0] ?? ''
      const lastYear = formatBossProfitPeriodLabel('weekly', lastYearKey, NOW)
      const month = formatBossProfitPeriodLabel('monthly', '2026-10', NOW)
      return (
        <div className="flex flex-col items-start gap-4">
          <PeriodStepper
            primary={week.primary}
            secondary={week.secondary}
            jumpBack={{ label: '이번 주로 이동', onClick: noop, disabled: true }}
            prev={{ label: '이전 주', onClick: noop }}
            next={{ label: '다음 주', onClick: noop }}
            jumpForward={{ label: '이번 주로 이동', onClick: noop, disabled: true }}
          />
          <PeriodStepper
            size="sm"
            primary={lastYear.primary}
            secondary={lastYear.secondary}
            year={lastYearKey.slice(0, 4)}
            prev={{ label: '이전 주', onClick: noop }}
            next={{ label: '다음 주', onClick: noop }}
            jumpForward={{ label: '이번 주로 이동', onClick: noop }}
          />
          <PeriodStepper
            size="sm"
            primary={month.primary}
            secondary={month.secondary}
            prev={{ label: '이전 달', onClick: noop }}
            next={{ label: '다음 달', onClick: noop }}
            jumpForward={{ label: '이번 달로 이동', onClick: noop }}
          />
        </div>
      )
    },
  },
} satisfies Cards
