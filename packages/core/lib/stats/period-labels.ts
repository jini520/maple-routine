/**
 * 통계 카드가 기간을 부르는 이름. 추이 막대의 축 글자 · 말풍선 제목과 누적 말풍선의 `…까지` 가 같은 이름을 쓴다.
 */
import { weekOfMonthLabel } from '../boss/boss-profit-period'
import type { BossCycle } from '../../types'

/** 기간 이름. 주간은 `10월 1주차`, 월간은 `10월` 이다. 기간 줄이 부르는 이름과 같다 */
export function statsPeriodTitle(cycle: BossCycle, periodKey: string): string {
  return cycle === 'monthly' ? `${Number(periodKey.slice(5, 7))}월` : weekOfMonthLabel(periodKey)
}

/** 추이 축 글자 줄. 주간은 `10월` · `1주차` 두 줄이다. `10월 1주차` 한 줄은 여덟 칸에 안 들어간다 */
export function statsAxisLines(cycle: BossCycle, periodKey: string): string[] {
  return statsPeriodTitle(cycle, periodKey).split(' ')
}
