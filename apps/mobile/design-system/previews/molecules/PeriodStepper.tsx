import { formatBossProfitPeriodLabel, getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'

import type { Cards } from '../../card'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'

/** 카드의 오늘. 지난해의 주를 보이려고 해가 바뀐 뒤로 둔다 */
const NOW = new Date('2027-01-14T03:00:00Z')
/** 2026년 11월의 넷째 리셋 목요일 */
const PAST_WEEK = '2026-11-26'

const past = formatBossProfitPeriodLabel('weekly', PAST_WEEK, NOW)
const current = formatBossProfitPeriodLabel('weekly', getCurrentBossProfitPeriod('weekly', NOW).periodKey, NOW)
const none = (): void => undefined

export const cards: Cards = {
  PeriodStepper: {
    height: 220,
    width: 380,
    render: () => (
      <div className="flex flex-col">
        <span className="text-xs text-text-muted">지난해의 주(가계부)</span>
        <PeriodStepper
          primary={past.primary}
          secondary={past.secondary}
          year={PAST_WEEK.slice(0, 4)}
          prev={{ label: '이전 주', onPress: none }}
          next={{ label: '다음 주', onPress: none }}
        />
        <span className="text-xs text-text-muted">겹화살표(파티 스케줄)</span>
        <PeriodStepper
          primary={past.primary}
          secondary={past.secondary}
          jumpBack={{ label: '이번 주로 이동', disabled: true, onPress: none }}
          prev={{ label: '이전 주', onPress: none }}
          next={{ label: '다음 주', onPress: none }}
          jumpForward={{ label: '이번 주로 이동', onPress: none }}
        />
        <span className="text-xs text-text-muted">이번 주, 다음이 막힘(주간 보스 수입)</span>
        <PeriodStepper
          primary={current.primary}
          secondary={current.secondary}
          prev={{ label: '이전 기간', onPress: none }}
          next={{ label: '다음 기간', disabled: true, onPress: none }}
          jumpForward={{ label: '이번 주로 이동', disabled: true, onPress: none }}
        />
      </div>
    ),
  },
}
