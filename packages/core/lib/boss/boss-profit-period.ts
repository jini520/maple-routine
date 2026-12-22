import type { BossCycle } from '../../types'
import { resetWeekStartOf } from '../calendar'
import { getMostRecentWeeklyResetKst } from '../scheduler/reset-clock'

const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/**
 * 스케줄러 API(`date` 파라미터)로 조회 가능한 최소 날짜.
 *
 * 이 API 자체가 신규 도입돼 그 이전 데이터가 존재하지 않는 고정 하한선이다. 오늘 날짜 기준으로
 * 매일 밀려나는 롤링 윈도우가 아니므로 시간이 지나도 이 값을 다시 계산할 필요가 없다.
 */
export const MIN_SCHEDULER_DATE = '2026-07-01'

/**
 * 스케줄러 API `date` 파라미터가 실제로 받아들이는 롤링 조회 가능 일수. 오늘−14일은 조회되지
 * 않고 오늘−13일까지만 조회된다. `MIN_SCHEDULER_DATE`(API 자체가 존재하기 시작한 고정
 * 하한선)와는 별개로, 매일 하루씩 앞으로 밀리는 제약이다.
 */
const ROLLING_QUERY_WINDOW_DAYS = 13

export interface BossProfitPeriod {
  periodKey: string // 저장/조회 시 unique key로 쓰이는 안정적인 문자열
  label: string // 화면 표시용 ("이번 주" | "이번 달")
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function toKstWallClock(date: Date): Date {
  return new Date(date.getTime() + KST_OFFSET_MS)
}

/**
 * 보스 수익 기록의 unique key(ocid+boss+difficulty+기간)에 쓰이는 기간.
 *
 * - weekly: 가장 최근 주간 리셋(KST 목요일 00:00, lib/scheduler/reset-clock)의 KST 날짜를 periodKey로 쓴다.
 * - monthly: 월간 보스(검은마법사)의 Nexon 서버 리셋 시각은 KST 기준 매월 1일 00:00 이다.
 */
export function getCurrentBossProfitPeriod(cycle: BossCycle, now: Date): BossProfitPeriod {
  if (cycle === 'weekly') {
    const resetKst = toKstWallClock(getMostRecentWeeklyResetKst(now))
    const periodKey = `${resetKst.getUTCFullYear()}-${pad(resetKst.getUTCMonth() + 1)}-${pad(resetKst.getUTCDate())}`
    return { periodKey, label: '이번 주' }
  }

  const nowKst = toKstWallClock(now)
  const periodKey = `${nowKst.getUTCFullYear()}-${pad(nowKst.getUTCMonth() + 1)}`
  return { periodKey, label: '이번 달' }
}

function parseWeeklyPeriodKey(periodKey: string): { year: number; month: number; day: number } {
  const [year, month, day] = periodKey.split('-').map(Number)
  return { year, month, day }
}

function parseMonthlyPeriodKey(periodKey: string): { year: number; month: number } {
  const [year, month] = periodKey.split('-').map(Number)
  return { year, month }
}

function formatWeeklyPeriodKey(utcMs: number): string {
  const date = new Date(utcMs)
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

function formatMonthlyPeriodKey(year: number, month: number): string {
  return `${year}-${pad(month)}`
}

/** 한 칸 이동한 periodKey. weekly는 ±7일, monthly는 ±1개월. */
export function getAdjacentPeriodKey(
  cycle: BossCycle,
  periodKey: string,
  direction: 'prev' | 'next',
): string {
  const sign = direction === 'next' ? 1 : -1

  if (cycle === 'weekly') {
    const { year, month, day } = parseWeeklyPeriodKey(periodKey)
    const shiftedMs = Date.UTC(year, month - 1, day) + sign * 7 * 24 * 60 * 60 * 1000
    return formatWeeklyPeriodKey(shiftedMs)
  }

  const { year, month } = parseMonthlyPeriodKey(periodKey)
  const zeroBasedMonth = month - 1 + sign
  const shiftedYear = year + Math.floor(zeroBasedMonth / 12)
  const shiftedMonth = ((zeroBasedMonth % 12) + 12) % 12
  return formatMonthlyPeriodKey(shiftedYear, shiftedMonth + 1)
}

/**
 * periodKey 가 now 기준 현재 기간보다 미래가 아닌가.
 * true면 이 기간에서 next 방향 네비게이션 버튼을 비활성화해야 한다.
 */
export function isLatestPeriod(cycle: BossCycle, periodKey: string, now: Date): boolean {
  const currentPeriodKey = getCurrentBossProfitPeriod(cycle, now).periodKey
  return periodKey >= currentPeriodKey
}

/**
 * 이미 지난 기간인데도 그 안에 아직 진행 중인 주가 들어 있는가.
 *
 * 월간 탭에서 한 주가 달 경계를 걸칠 때만 참이다. 2026년 7월의 마지막 리셋은 7월 30일(목)이라
 * 그 주(7/30~8/5)는 "7월 5주차"이면서 8월 5일까지 이어진다. 8월 1일 00:00에 7월은 지난 달이
 * 되지만 그 주는 여전히 진행 중이므로, 7월 화면은 아직 "다 끝난 과거"가 아니다.
 *
 * weekly에서는 항상 거짓이다: 지난 주는 언제나 완전히 닫혀 있고, 진행 중인 주는 그 자체가
 * 최신 기간이라 isLatestPeriod가 이미 참이다.
 */
export function containsInProgressWeek(cycle: BossCycle, periodKey: string, now: Date): boolean {
  if (cycle !== 'monthly' || isLatestPeriod('monthly', periodKey, now)) {
    return false
  }
  return getWeeklyPeriodKeysInMonth(periodKey).includes(getCurrentBossProfitPeriod('weekly', now).periodKey)
}



export interface BossProfitPeriodLabel {
  primary: string // "이번 주" | "지난 주" | "이번 달" | "지난 달" | "{M}월 {N}주차" | "{YYYY}년 {M}월"
  secondary: string // weekly: "{M}월 {D}일 ~ {M}월 {D}일" (그 주의 시작~끝 날짜), monthly: "{YYYY}년 {M}월"primary와 무관하게 항상 정확한 날짜를 담는다
}

/**
 * monthPeriodKey(`YYYY-MM`)가 속한 달 안에 리셋(목요일)이 있는 weekly periodKey 목록. 오름차순이다.
 * "주가 두 달에 걸치면 그 주가 시작하는 목요일이 속한 달 기준"이라는 규칙은 이미 weekly periodKey 정의(리셋 목요일의
 * KST 날짜) 자체에 반영되어 있으므로, 이 함수는 단순히 그 달의 모든 목요일 날짜를 나열하면 된다.
 */
export function getWeeklyPeriodKeysInMonth(monthPeriodKey: string): string[] {
  const { year, month } = parseMonthlyPeriodKey(monthPeriodKey)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()

  const result: string[] = []
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
    if (dayOfWeek === 4) {
      result.push(formatWeeklyPeriodKey(Date.UTC(year, month - 1, day)))
    }
  }
  return result
}

/** 주간 기간 키의 `n월 m주차`. 주 키(목요일)가 든 달에서 몇째 주인가다 */
export function weekOfMonthLabel(periodKey: string): string {
  const { year, month } = parseWeeklyPeriodKey(periodKey)
  const weekIndex = getWeeklyPeriodKeysInMonth(`${year}-${pad(month)}`).indexOf(periodKey)
  return `${month}월 ${weekIndex + 1}주차`
}

/** 기간 라벨. now 기준 최근 2개 기간(이번/지난)만 상대 표현을 쓰고, 그 이전은 절대 표현을 쓴다. */
export function formatBossProfitPeriodLabel(
  cycle: BossCycle,
  periodKey: string,
  now: Date,
): BossProfitPeriodLabel {
  const currentPeriodKey = getCurrentBossProfitPeriod(cycle, now).periodKey

  if (cycle === 'weekly') {
    const { year, month, day } = parseWeeklyPeriodKey(periodKey)
    const startMs = Date.UTC(year, month - 1, day)
    const endMs = startMs + 6 * 24 * 60 * 60 * 1000
    const end = new Date(endMs)
    const secondary = `${month}월 ${day}일 ~ ${end.getUTCMonth() + 1}월 ${end.getUTCDate()}일`

    const prevPeriodKey = getAdjacentPeriodKey('weekly', currentPeriodKey, 'prev')
    if (periodKey === currentPeriodKey) {
      return { primary: '이번 주', secondary }
    }
    if (periodKey === prevPeriodKey) {
      return { primary: '지난 주', secondary }
    }

    return { primary: weekOfMonthLabel(periodKey), secondary }
  }

  const { year, month } = parseMonthlyPeriodKey(periodKey)
  const secondary = `${year}년 ${month}월`

  const prevPeriodKey = getAdjacentPeriodKey('monthly', currentPeriodKey, 'prev')
  if (periodKey === currentPeriodKey) {
    return { primary: '이번 달', secondary }
  }
  if (periodKey === prevPeriodKey) {
    return { primary: '지난 달', secondary }
  }

  return { primary: secondary, secondary }
}

/**
 * 그 기간에 **든 날짜 전부**(KST `YYYY-MM-DD`, 오름차순).
 *
 * `getBackfillQueryDate` 는 기간당 **한 날짜**만 낸다(그 기간이 가장 온전히 반영되는 시점). 그것으로는
 * 그 기간에 잡았다 까지만 알 수 있고 **며칟날인지는 안 나온다**. 일일 해상도는 날짜들을 훑어
 * 미완료 → 완료 로 뒤집힌 지점을 찾아야 나오므로, 이 함수가 그 훑을 목록을 만든다.
 *
 * 주간은 리셋 목요일부터 이레, 월간은 1일부터 그 달 마지막 날까지다. **달을 넘는 주도 그냥 이어진다**.
 * `Date.UTC` 로 더하므로 월말 경계를 따로 다루지 않는다.
 */
export function getPeriodDateKeys(cycle: BossCycle, periodKey: string): string[] {
  if (cycle === 'weekly') {
    const { year, month, day } = parseWeeklyPeriodKey(periodKey)
    const startMs = Date.UTC(year, month - 1, day)
    return Array.from({ length: 7 }, (_, index) =>
      formatWeeklyPeriodKey(startMs + index * 24 * 60 * 60 * 1000),
    )
  }

  const { year, month } = parseMonthlyPeriodKey(periodKey)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Array.from({ length: daysInMonth }, (_, index) =>
    formatWeeklyPeriodKey(Date.UTC(year, month - 1, index + 1)),
  )
}

/** 기간의 첫날(KST `YYYY-MM-DD`). 주간은 리셋 목요일, 월간은 그 달 1일이다. */
export function periodStartDateKey(periodKey: string): string {
  return periodKey.split('-').length === 2 ? `${periodKey}-01` : periodKey
}

/**
 * 기간을 든 참조 데이터 한 줄. `from` 부터 `until` 전까지 유효하다.
 *
 * 값은 KST `YYYY-MM-DD` 이거나 `YYYY-MM-DDTHH:mm` 이다. 시각이 없으면 그 날 00:00 이다. 시각을
 * 드는 것은 패치가 리셋 시각과 다른 때 적용될 때다. 09-17 패치는 오전 10시인데 주간 리셋은 그 날
 * 00:00 이라 열 시간이 어긋난다.
 */
export interface EffectivePeriod {
  from?: string
  until?: string
}

/** 서버 줄의 기간 칸(`validFrom` · `validUntil`)을 판정이 읽는 모양으로. */
export function periodOf(row: { validFrom?: string; validUntil?: string }): EffectivePeriod {
  return {
    ...(row.validFrom === undefined ? {} : { from: row.validFrom }),
    ...(row.validUntil === undefined ? {} : { until: row.validUntil }),
  }
}

/** KST 벽시계를 경계와 견줄 수 있는 `YYYY-MM-DDTHH:mm` 으로. */
function kstStamp(now: Date): string {
  const kst = toKstWallClock(now)
  const date = `${kst.getUTCFullYear()}-${pad(kst.getUTCMonth() + 1)}-${pad(kst.getUTCDate())}`
  return `${date}T${pad(kst.getUTCHours())}:${pad(kst.getUTCMinutes())}`
}

/**
 * 이 기간에서 그 경계가 이미 지났는가.
 *
 * 경계 날이 기간 첫날과 다르면 날짜만 견준다. 같을 때만 시계를 본다. 그래서 지난 기간과 다음
 * 기간의 답이 안 바뀌고, 09-17 새벽 열 시간만 옛 줄을 쓴다.
 *
 * @param now 없으면 시각을 무시한다(그 날 00:00 로 본다).
 */
function boundaryReached(boundary: string, periodStart: string, now?: Date): boolean {
  const boundaryDate = boundary.slice(0, 10)
  if (boundaryDate !== periodStart) return boundaryDate < periodStart
  if (boundary.length === boundaryDate.length || now === undefined) return true
  const stamp = kstStamp(now)
  // 아직 안 온 기간은 첫날로 판정한다. 그 기간이 이번 주의 시계에 끌려 내내 옛 값을 들면 안
  // 된다. 그 주는 열 시간만 빼고 전부 새 값이다.
  if (stamp.slice(0, 10) < periodStart) return true
  return stamp >= boundary
}

/**
 * 그 줄이 이 기간에 유효한가. 기간의 첫날로 판정한다.
 *
 * 드롭 기록에는 처치 날짜가 없어 기간 가운데의 날짜를 가를 수 없다. 첫날로 보면 적용일 전 날을
 * 품은 기간이 옛 줄을 쓴다. 9월 기간의 검은마법사가 09-17 에 빠진 교환권을 얻을 수 있는 이유다.
 *
 * @param now 경계가 기간 첫날 안에 시각까지 들고 있을 때만 쓴다. 안 주면 그 날 00:00 로 본다.
 */
export function isEffectiveIn(row: EffectivePeriod, periodKey: string, now?: Date): boolean {
  const start = periodStartDateKey(periodKey)
  return (
    (row.from === undefined || boundaryReached(row.from, start, now)) &&
    (row.until === undefined || !boundaryReached(row.until, start, now))
  )
}

/**
 * 그 줄이 이 기간 **어느 때라도** 유효했는가.
 *
 * 기록을 지우는 판정이 쓴다. 시계로 가르면 09-17 09시에 적은 교환권을 10시에 앱이 지운다. 시각
 * 없는 경계에서는 `isEffectiveIn` 과 답이 같다. 경계가 언제나 기간 첫날에 서기 때문이다.
 */
export function isEffectiveAnytimeIn(row: EffectivePeriod, periodKey: string): boolean {
  const start = periodStartDateKey(periodKey)
  // `until` 은 자른 날짜가 아니라 경계 그대로와 견준다. 시각을 든 경계는 첫날보다 뒤라서
  // `'2026-09-17' < '2026-09-17T10:00'` 이 참이 되고, 그 날 안에서 끝나는 줄이 그 기간에 남는다.
  return (row.from === undefined || row.from.slice(0, 10) <= start) && (row.until === undefined || start < row.until)
}

/**
 * 과거 기간 백필에 쓸 조회 날짜(`YYYY-MM-DD`).
 * 그 기간의 완료 현황이 가장 온전히 반영되는 시점, 곧 다음 리셋 직전(그 기간의 마지막 날)을 쓴다.
 * weekly: periodKey(리셋 목요일) + 6일. monthly: periodKey가 속한 달의 마지막 날.
 */
export function getBackfillQueryDate(cycle: BossCycle, periodKey: string): string {
  if (cycle === 'weekly') {
    const { year, month, day } = parseWeeklyPeriodKey(periodKey)
    const endMs = Date.UTC(year, month - 1, day) + 6 * 24 * 60 * 60 * 1000
    return formatWeeklyPeriodKey(endMs)
  }

  const { year, month } = parseMonthlyPeriodKey(periodKey)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${pad(month)}-${pad(lastDay)}`
}

/**
 * now(KST) 기준으로 스케줄러 API 가 실제로 조회 가능한 최소 날짜(`YYYY-MM-DD`).
 * ROLLING_QUERY_WINDOW_DAYS만큼 매일 앞으로 밀리는 하한선이다.
 */
export function getMinQueryableDate(now: Date): string {
  const kstWallClock = toKstWallClock(now)
  const shiftedMs = Date.UTC(
    kstWallClock.getUTCFullYear(),
    kstWallClock.getUTCMonth(),
    kstWallClock.getUTCDate() - ROLLING_QUERY_WINDOW_DAYS,
  )
  return formatWeeklyPeriodKey(shiftedMs)
}

/**
 * 스케줄러를 부르고 보스 기록을 적는 가장 이른 날(`YYYY-MM-DD`). 오늘−13일 · `MIN_SCHEDULER_DATE` · 시작 주 목요일(기록 시작일이 든 리셋
 * 주의 목요일) 가운데 가장 늦은 날이다.
 *
 * 시작일이 아니라 그 주의 목요일인 것은 보스 기록이 리셋 주(목요일 시작)와 달 단위라서다. 주 중간부터 부르면 그 주의 앞 처치일을 모른다.
 *
 * @param startDateKey 기록 시작일. 없으면 시작일로 막지 않는다
 */
export function schedulerFloorDateKey(now: Date, startDateKey: string | null): string {
  const rollingFloor = getMinQueryableDate(now)
  const floor = rollingFloor > MIN_SCHEDULER_DATE ? rollingFloor : MIN_SCHEDULER_DATE
  if (startDateKey === null) return floor
  const thursday = resetWeekStartOf(startDateKey)
  return thursday > floor ? thursday : floor
}

/**
 * 시작 주 목요일에 보이는 기간인가. 주간은 그 주부터, 월간은 그 목요일이 든 달부터 보인다. 목요일이 없으면 모두 보인다.
 *
 * @param periodKey 주간 `YYYY-MM-DD` · 월간 `YYYY-MM`
 */
export function isPeriodShownFrom(periodKey: string, startWeekKey: string | null): boolean {
  if (startWeekKey === null) return true
  return periodKey.length === 7 ? periodKey >= startWeekKey.slice(0, 7) : periodKey >= startWeekKey
}

/**
 * now(KST) 기준으로 스케줄러 API가 받아들이는 최대 날짜(YYYY-MM-DD). 오늘−1일이다.
 *
 * `date=오늘` 과 미래 날짜는 400 `OPENAPI00004` 다. `오늘−1일` 은 **집계가 끝나기 전(KST 새벽)엔
 * 400 `OPENAPI00009`** 지만 그 뒤에는 정상 조회된다. 그래서 상한을 오늘−2일로 낮추지 않는다.
 * 낮추면 집계가 끝난 목요일 아침에 볼 수 있는 지난 주를 우리가 스스로 가리게 된다. 새벽의
 * 00009는 실패가 아니라 `notCollected` 상태로 흡수한다(resolvePeriodDataState).
 */
export function getMaxQueryableDate(now: Date): string {
  const kstWallClock = toKstWallClock(now)
  const shiftedMs = Date.UTC(
    kstWallClock.getUTCFullYear(),
    kstWallClock.getUTCMonth(),
    kstWallClock.getUTCDate() - 1,
  )
  return formatWeeklyPeriodKey(shiftedMs)
}

/**
 * 이 기간(cycle, periodKey)을 지금 백필로 조회할 수 있는가. 캐시된 기록이
 * 이미 있는지와는 무관하게, 순수하게 "지금 API를 호출하면 성공할 수 있는가"만 본다.
 *
 * 하한 둘(API가 존재하기 시작한 고정 하한선 MIN_SCHEDULER_DATE, 매일 밀리는 롤링 하한선
 * getMinQueryableDate) 중 더 늦은 쪽과, 상한 하나(getMaxQueryableDate = 오늘−1일) 사이여야 한다.
 * **상한은에서 추가됐다**. 전에는 하한만 봐서 현재 기간(조회일이 미래)에도
 * "조회 가능"이라 답했고, 그 답을 믿고 호출하면 400이었다.
 *
 * 주의: 이 함수는 "백필 가능성"만 답한다. **현재 기간을 볼 수 있는가는 다른 질문이다**. 그건
 * 실시간 동기화가 담당하므로 resolvePeriodDataState의 isCurrentPeriod로 갈라 다룬다.
 */
export function isPeriodQueryable(cycle: BossCycle, periodKey: string, now: Date): boolean {
  const date = getBackfillQueryDate(cycle, periodKey)
  const rollingFloor = getMinQueryableDate(now)
  const effectiveFloor = rollingFloor > MIN_SCHEDULER_DATE ? rollingFloor : MIN_SCHEDULER_DATE
  return date >= effectiveFloor && date <= getMaxQueryableDate(now)
}

/**
 * 한 기간을 조회하려 한 결과 중 **영속되지 않는** 것(이번 세션의 시도 결과).
 *
 * `outOfRange` 가 여기 있는 이유: 우리가 계산한 조회 구간 안인데도 API가 400 `OPENAPI00004` 로
 * 거부하는 경우가 있다. 그 날짜에 이 캐릭터가 지금 월드에 없었거나(월드 리프) 휴면이었던 경우다
 * (구분 불가). 날짜만 보면 알 수 없으므로 **응답이 알려준 사실**로
 * 상태를 정한다. 다만 아직 영속하지 않으므로 다음 방문에 한 번 더 호출한다(후속 과제).
 */
export type PeriodQueryOutcome = 'notCollected' | 'outOfRange' | 'failed'

/**
 * 한 (캐릭터, 기간)의 표시 상태.
 *
 * | 상태 | 뜻 | 사용자 행동 |
 * |---|---|---|
 * | recorded | 기록이 있다 | — |
 * | confirmedEmpty | 조회해서 0건을 확인했다 | 없음 |
 * | notCollected | 아직 집계 전(OPENAPI00009) | 없음(나중에 자동) |
 * | outOfRange | 조회 구간 밖(윈도우 밖·월드 이전 이전) | 없음 |
 * | failed | 그 외 실패 | 다시 시도 |
 */
export type PeriodDataState =
  | 'recorded'
  | 'confirmedEmpty'
  | 'notCollected'
  | 'outOfRange'
  | 'failed'

export interface PeriodDataStateInput {
  /** 그 tab의 "지금" 기간인가. 실시간 동기화가 원천이라 백필 조회 가능성을 보지 않는다. */
  isCurrentPeriod: boolean
  hasRecords: boolean
  /**
   * 창이 그 기간의 어느 날을 **확정 관측했는가**. 조회해서 봤다는 뜻이지 조회 불가로 굳힌 것이
   * 아니다. 이 답은 조회 원장이 든다.
   */
  isObserved: boolean
  isQueryable: boolean
  /**
   * 조회 원장이 이 (캐릭터, 기간)을 **영구히 조회 불가로 알고 있는가.** `isQueryable` 과 갈라 든다.
   *
   * 그쪽은 날짜만 보는 전역 질문(`이 날짜를 API 가 받아 주나`)이고 이쪽은 캐릭터별 사실이다.
   * 월드 이전으로 새로 생긴 ocid 는 날짜 범위 안인데도 400 `OPENAPI00004` 를 돌려받는다.
   *
   * 값을 내는 곳은 `schedule-window/records` 의 `loadUnqueryablePeriodKeys`.
   */
  isProbedOutOfRange: boolean
  lastOutcome: PeriodQueryOutcome | null
}

/**
 * 화면과 백필이 같은 값을 공유하게 하는 한 자리 판정. 화면은 `isPeriodQueryable` 하나로 보고
 * 백필은 target 별로 따로 판정하면, 월간 탭에서 조회 불가 와 불러오지 못했습니다 가 동시에 뜬다.
 */
export function resolvePeriodDataState(input: PeriodDataStateInput): PeriodDataState {
  // 현재 기간은 백필 대상이 아니다. 조회일이 미래라 isQueryable이 false지만 "조회 불가"가 아니라
  // 실시간 동기화가 방금 알려준 사실이다. 처치가 0건이면 그것이 확정된 빈 상태다.
  if (input.isCurrentPeriod) {
    return input.hasRecords ? 'recorded' : 'confirmedEmpty'
  }
  if (input.hasRecords) {
    return 'recorded'
  }
  // 관측은 "조회해서 0건을 봤다"만 의미한다. 조회 불가 날짜는 관측으로 안 남으므로 이 분기는
  // 시간이 지나도 outOfRange 로 격하되지 않는다.
  if (input.isObserved) {
    return 'confirmedEmpty'
  }
  // 조회 자체가 불가능한 기간의 시도 결과는 신뢰하지 않는다(애초에 호출하지 않으므로 outcome이 남지 않는다).
  if (!input.isQueryable) {
    return 'outOfRange'
  }
  // 날짜로는 조회 가능한데 이 캐릭터에게만 막힌 기간. 눌러도 같은 400 이 돌아오므로 재시도를
  // 권하면 안 된다. `lastOutcome` 보다 앞이어야 이번 세션의 429 하나가 영구한 400 을 안 가린다.
  if (input.isProbedOutOfRange) {
    return 'outOfRange'
  }
  if (input.lastOutcome !== null) {
    return input.lastOutcome
  }
  // 창이 아직 이 기간을 못 받았다. 사용자가 조회를 트는 개념은 없어졌고(창이 진입할 때 채운다)
  // 남은 행동은 당겨서 새로고침 하나다.
  return 'failed'
}

/**
 * periodKey에서 한 단계 더 과거로 이동하면 MIN_SCHEDULER_DATE 이전이라 백필 자체가 불가능한
 * 기간에 도달하는지 확인한다. true면 이 기간에서 prev 방향 네비게이션 버튼을 비활성화해야 한다.
 * (weekly에 적용하면 MIN_SCHEDULER_DATE 이전 주로 이동을 막고, monthly에 적용하면 그 달이
 * 통째로 MIN_SCHEDULER_DATE 이전인 달로 이동을 막는다. 이미 진입한 기간 자체가 부분적으로만
 * 조회 불가능한 경우(예: 2026-07월 첫 며칠만 데이터 없음, 혹은 롤링 윈도우를 벗어난 경우)는
 * 막지 않는다. 이미 캐시된 기록이 있을 수 있으므로 isPeriodQueryable과 달리 여기서는 항상
 * MIN_SCHEDULER_DATE라는 고정 하한선만 본다. 롤링 윈도우로 인해 조회 자체가 안 되는 기간은
 * loadPeriod/backfillTarget이 API 호출만 건너뛰고("조회 불가" 표시), 네비게이션 자체는 막지
 * 않는다.)
 */
export function isEarliestNavigablePeriod(cycle: BossCycle, periodKey: string): boolean {
  const prevPeriodKey = getAdjacentPeriodKey(cycle, periodKey, 'prev')
  return getBackfillQueryDate(cycle, prevPeriodKey) < MIN_SCHEDULER_DATE
}

/**
 * 캐릭터별 상태를 화면(기간) 하나로 접은 상태. 캐릭터가 여러 명이면 상태가 섞이는데, 그때
 * **불확실을 확정으로 위장하지 않는다**. `confirmedEmpty`("0건 확정")는 **전원이** 확정했을 때만
 * 말한다. 하나라도 모르는 캐릭터가 있으면 그 사실을 우선한다(error-resilience 원칙 2).
 *
 * 우선순위: recorded > failed > notCollected > outOfRange > confirmedEmpty
 * - recorded가 최상위인 이유: 보여줄 기록이 있으면 그것이 화면의 주인이고, 나머지 캐릭터의
 *  미확인은 목록 안 표식으로 다룬다.
 * - failed가 앞에 오는 이유: **사용자가 할 수 있는 행동이 있는 상태**라 묻히면 안 된다.
 */
export function resolvePagePeriodState(states: PeriodDataState[]): PeriodDataState {
  if (states.length === 0) {
    return 'confirmedEmpty'
  }
  const priority: PeriodDataState[] = [
    'recorded',
    'failed',
    'notCollected',
    'outOfRange',
    'confirmedEmpty',
  ]
  return priority.find((candidate) => states.includes(candidate)) ?? 'confirmedEmpty'
}
