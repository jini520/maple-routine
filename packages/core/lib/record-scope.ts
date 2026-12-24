/**
 * 이 기기가 서버에서 받은 기록의 범위와 그 계산. 새로 로그인한 기기는 이번 주의 기록만 받고, 나머지는 그 기록을 보는 페이지를 열 때
 * 받는다. 범위가 `null` 이면 전부 받은 기기다.
 *
 * 주는 리셋 주이고 목요일 날짜(`YYYY-MM-DD`)로 부른다.
 *
 * @see docs/foundation/server-sync.md `받은 범위`
 */
import { datesBetween, monthBounds, resetWeekStartOf, shiftDateKey } from './calendar'

/**
 * 주로 나누지 않고 전부 아니면 받지 않는 묶음. `cashbook` 은 가계부 기록 · 인벤토리 · 기억한 레벨, `drops` 는 드롭과 그 드롭의 수익
 * 건이다.
 */
export type RecordGroup = 'cashbook' | 'drops'

export const RECORD_GROUPS: readonly RecordGroup[] = ['cashbook', 'drops']

export interface RecordScope {
  /** 이 목요일부터는 앞으로 오는 주까지 모두 받는다. 가계부 묶음을 받지 않아도 이 날부터의 가계부 기록은 있다 */
  from: string
  /** `from` 앞에서 더 받은 주의 목요일들 */
  weeks: readonly string[]
  /** 전부 받은 묶음 */
  whole: readonly RecordGroup[]
}

/** 한 페이지가 읽는 주와 묶음 */
export interface RecordNeed {
  weeks: readonly string[]
  whole: readonly RecordGroup[]
}

/** 두 날짜 사이의 날이 든 주. 두 끝을 포함하고 이른 주가 먼저다. */
export function weeksBetween(from: string, to: string): string[] {
  return [...new Set(datesBetween(from, to).map(resetWeekStartOf))]
}

/** 그 달의 날이 하루라도 든 주. 달이 바뀌는 주는 두 달에 모두 든다. */
export function weeksOfMonth(monthKey: string): string[] {
  const { from, to } = monthBounds(monthKey)
  return weeksBetween(from, to)
}

/** 보스 기간이 걸치는 주. 주간 키는 그 주 하나, 월간 키는 그 달과 겹치는 주다. */
export function weeksOfPeriod(periodKey: string): string[] {
  return periodKey.length === 'YYYY-MM'.length ? weeksOfMonth(periodKey) : [resetWeekStartOf(periodKey)]
}

/** 그 날이 받은 주에 드는지 */
export function isDateReceived(scope: RecordScope | null, dateKey: string): boolean {
  return scope === null || dateKey >= scope.from || scope.weeks.includes(resetWeekStartOf(dateKey))
}

/** 받아야 하는데 받지 않은 주와 묶음. 다 받았으면 `null` */
export function missingRecords(scope: RecordScope | null, need: RecordNeed): RecordNeed | null {
  if (scope === null) return null
  const weeks = need.weeks.filter((week) => !isDateReceived(scope, week))
  const whole = need.whole.filter((group) => !scope.whole.includes(group))
  return weeks.length === 0 && whole.length === 0 ? null : { weeks, whole }
}

/**
 * 보스 기간 하나를 보이기 전에 받을 것. 그 기간의 주를 다 받았으면 `null` 이고, 아니면 그 달과 겹치는 받지 않은 주 전부다. 주를 하나씩
 * 받으면 주를 옮길 때마다 기다린다.
 */
export function missingOfPeriod(scope: RecordScope | null, periodKey: string): RecordNeed | null {
  if (weeksOfPeriod(periodKey).every((week) => isDateReceived(scope, week))) return null
  return missingRecords(scope, { weeks: weeksOfMonth(periodKey.slice(0, 'YYYY-MM'.length)), whole: [] })
}

const previousWeek = (week: string): string => shiftDateKey(week, -7)

/**
 * 받은 것을 더한 범위. 가계부 묶음을 다 받았으면 `from` 바로 앞까지 이어진 주는 `from` 을 앞당겨 `weeks` 에 남기지 않는다. 받기 전에는
 * 앞당기지 않는다. `from` 부터의 가계부 기록은 늘 기기에 있다는 약속이 깨진다.
 */
export function withReceived(scope: RecordScope, received: RecordNeed): RecordScope {
  const whole = RECORD_GROUPS.filter((group) => scope.whole.includes(group) || received.whole.includes(group))
  const weeks = new Set([...scope.weeks, ...received.weeks].filter((week) => week < scope.from))
  let from = scope.from
  if (whole.includes('cashbook')) {
    for (let before = previousWeek(from); weeks.delete(before); before = previousWeek(from)) from = before
  }
  return { from, weeks: [...weeks].sort(), whole }
}
