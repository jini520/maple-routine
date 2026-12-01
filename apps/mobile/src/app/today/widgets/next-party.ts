/**
 * 다음 파티 스케줄 위젯이 그릴 회차와 회차마다의 D-day 줄 글자. 위젯이 분마다 읽는 시계로 다시 고른다.
 */
import { remainingLabelOf } from '@maple-routine/core/features/party-appointments/agenda'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'

const DAY_MS = 24 * 60 * 60 * 1000

/** 고르고 글자를 정하는 데 드는 회차의 시각. `NextPartyView` 가 이 모양을 품는다 */
export interface NextPartyTiming {
  /** KST 시작 날짜 `YYYY-MM-DD` */
  dateKey: string
  startsAtMs: number
  endsAtMs: number
}

/**
 * 그릴 회차. 진행 중이거나 오늘(KST) 시작할 회차가 있으면 모두이고, 없으면 시작 전인 가장 가까운 회차 하나다. 끝난 회차는 뺀다.
 *
 * @param list 시작 순으로 늘어놓은 회차
 */
export function shownOccurrences<T extends NextPartyTiming>(list: readonly T[], nowMs: number): T[] {
  const todayKey = getCurrentKstDateKey(new Date(nowMs))
  const alive = list.filter((occurrence) => occurrence.endsAtMs > nowMs)
  const today = alive.filter((occurrence) => occurrence.startsAtMs <= nowMs || occurrence.dateKey === todayKey)
  return today.length > 0 ? today : alive.slice(0, 1)
}

/** `D-n`. n 은 KST 오늘부터 시작 날짜까지의 날 수이고, 진행 중이면 어제 시작했어도 0 이다 */
export function dDayLabelOf(occurrence: NextPartyTiming, nowMs: number): string {
  if (occurrence.startsAtMs <= nowMs) return 'D-0'
  const todayKey = getCurrentKstDateKey(new Date(nowMs))
  const days = Math.round((Date.parse(`${occurrence.dateKey}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / DAY_MS)
  return `D-${Math.max(days, 0)}`
}

/** D-day 옆의 글자. 진행 중이면 `진행 중`, 오늘이면 남은 시간, 그 밖은 `금 11/27` */
export function whenLabelOf(occurrence: NextPartyTiming, nowMs: number): string {
  if (occurrence.startsAtMs <= nowMs) return '진행 중'
  if (occurrence.dateKey === getCurrentKstDateKey(new Date(nowMs))) return remainingLabelOf(occurrence.startsAtMs - nowMs)
  const date = new Date(`${occurrence.dateKey}T00:00:00Z`)
  return `${WEEKDAY_LABELS[date.getUTCDay()]} ${date.getUTCMonth() + 1}/${date.getUTCDate()}`
}
