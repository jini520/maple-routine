/**
 * 가계부가 **보는 기간과 고른 날**. 앱 화면과 웹 페이지가 같은 축 · 같은 이동 규칙을 쓴다.
 *
 * 축이 둘이다. 주간은 게임의 주라 목요일에 시작해 보스 수익과 같은 주가 되고, 월간은 일요일에 시작하는 달력 월이다.
 * 상태도 둘로 갈려 있다(`monthKey` · `weekStartKey`). 하나로 합쳐 파생시키면 두 축의 이동 단위가 하나가 되어 어느 화살표를
 * 눌러도 같은 거리를 움직인다. 보기를 바꿀 때만 한 번씩 맞춘다.
 *
 * 화살표 · 겹화살표는 보는 기간과 **고른 날을 함께** 옮긴다. 고른 날을 두고 오면 격자는 6월인데 아래 목록은 8월 23일이 서서, 한 화면의
 * 두 구역이 서로 다른 때를 말한다.
 *
 * @example
 * const now = new Date()
 * const period = useCashbookPeriod(now)
 * <CalendarGrid weeks={period.weeks} selectedDateKey={period.selectedDateKey} onSelectDate={period.selectDate} … />
 */
import { useCallback, useEffect, useRef } from 'react'

import { usePageState } from '../page-visit/page-state'
import { formatBossProfitPeriodLabel, getAdjacentPeriodKey, isLatestPeriod, type BossProfitPeriodLabel } from '../../lib/boss/boss-profit-period'
import {
  buildCalendarMonth,
  buildResetWeek,
  getAdjacentMonthKey,
  getCurrentMonthKey,
  monthKeyOf,
  resetWeekStartOf,
  type CalendarWeek,
} from '../../lib/calendar'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { useDataStartDateStore } from '../data-start-date/store'
import { dataStartFloorDateKey, startWeekFloorDateKey, startWeekFloorMonthKey, startWeekFloorWeekKey } from './range'

export interface CashbookPeriod {
  readonly isWeekly: boolean
  /** 월간이 보는 달(`2026-11`) */
  readonly monthKey: string
  /** 주간이 보는 주의 목요일(`2026-11-26`) */
  readonly weekStartKey: string
  readonly selectedDateKey: string
  readonly todayDateKey: string
  readonly todayMonthKey: string
  /** 격자에 그릴 주들. 주간이면 주 하나다 */
  readonly weeks: readonly CalendarWeek[]
  /**
   * 열지도 기준이자 미리 읽는 창의 한가운데인 달. 두 보기가 같은 달을 본다. 걸치는 주는 목요일이 든 달이다. 주간에서 받은 이레로 기준을
   * 내면 7칸 중 하나는 언제나 최대가 되어 아무것도 안 한 주도 한 칸이 새까매진다.
   */
  readonly heatMonthKey: string
  /** 열지도 기준선을 낼 그 달의 격자 */
  readonly heatWeeks: readonly CalendarWeek[]
  readonly label: BossProfitPeriodLabel
  /**
   * 기간 이름 앞에 작게 서는 연도. 주간이고 올해가 아닐 때만이다. 주간 이름은 두 줄 다 연도가 없어(`8월 1주차` · `8월 6일 ~ 8월 12일`)
   * 해를 넘겨 거슬러 올라가면 어느 해인지가 사라진다. 월간은 이름이 이미 연도를 든다. 걸치는 주는 목요일의 해다.
   */
  readonly year: string | null
  /** 이번 주 · 이번 달이라 다음이 미래다 */
  readonly isLatest: boolean
  /**
   * 조회 한도(1년 6개월 전 그 달)가 바닥이다. 그 아래에 기기 DB 의 기록이 남아 있어도 안 간다. 한도 아래는 새로 받을 길이 없어 반쪽만
   * 채워진 달이 된다. 주간은 그 달 1일이 든 주까지라 월간보다 며칠 더 간다. 기록 시작일이 있으면 시작 주 목요일이 든 주 · 달이
   * 바닥이다. 그 앞의 보스 기록은 숨어서 보일 것이 없다.
   */
  readonly isEarliest: boolean
  /**
   * 보이는 가장 이른 날(시작 주 목요일). 그 앞의 칸은 앞뒤 달 칸처럼 흐리고 누르지 못한다(`inPeriod` 가 거짓). 기록 시작일이 없으면
   * `null` 이고 막지 않는다
   */
  readonly earliestDateKey: string | null
  /** 손으로 적는 기록의 가장 이른 날. 기록 시작일이고, 없으면 18개월 하한이다 */
  readonly entryFloorDateKey: string
  /**
   * 날 고르기. 월간 격자의 앞뒤 달 칸을 누르면 보는 달도 따라간다. 아니면 고른 날이 격자 밖에 놓인다. 이번 달과 한도 사이에서만
   * 따라가서, 한 번의 탭이 화살표가 막은 곳에 도착하지 않는다. 고른 날은 그대로 바뀐다. 미래의 날에도 적을 수 있어야 한다.
   */
  readonly selectDate: (dateKey: string) => void
  /** 화살표. 주간은 그 주의 목요일, 월간은 그 달 1일을 고른다 */
  readonly movePeriod: (delta: -1 | 1) => void
  /** 겹화살표. 보는 기간과 고른 날을 오늘로 옮긴다. 한도 바닥에서 한 칸씩 돌아오면 주간은 일흔여덟 번을 눌러야 했다 */
  readonly goToToday: () => void
  readonly showWeekly: () => void
  readonly showMonthly: () => void
  /** 그 날짜가 든 기간으로 옮겨 그 날을 고른다. 거래 내역의 `거래로 이동` 이 쓴다 */
  readonly showDate: (dateKey: string) => void
}

function selectStartDateKey(state: { startDateKey: string | null }): string | null {
  return state.startDateKey
}

/**
 * @param now 렌더당 한 번 만든 지금. 두 번 만들면 기간 경계를 사이에 두고 오늘과 기간 이름이 서로 다른 기간을 가리킬 수 있다
 */
export function useCashbookPeriod(now: Date): CashbookPeriod {
  const todayDateKey = getCurrentKstDateKey(now)
  const todayMonthKey = getCurrentMonthKey(now)
  const startDateKey = useDataStartDateStore(selectStartDateKey)
  const earliestDateKey = startDateKey === null ? null : startWeekFloorDateKey(todayDateKey, startDateKey)
  // 들어오면 주간이다. 고른 값은 기억하지 않는다. 보스 수익의 탭과 같은 화면 상태다.
  const [isWeekly, setIsWeekly] = usePageState(true)
  const [monthKey, setMonthKey] = usePageState(() => getCurrentMonthKey(now))
  const [weekStartKey, setWeekStartKey] = usePageState(() => resetWeekStartOf(todayDateKey))
  const [selectedDateKey, setSelectedDateKey] = usePageState(todayDateKey)

  /**
   * 자정을 넘긴 렌더. 오늘을 보고 있었으면 고른 날을 새 오늘로 옮기고, 보던 주가 그 오늘의 주였으면 주도 옮긴다. 다른 날을 골라
   * 두었으면 아무것도 안 옮긴다. 지난 기록을 보던 자리를 자정이 빼앗으면 안 되고, 주만 옮기면 고른 날이 격자 밖에 남는다.
   */
  const previousTodayKey = useRef(todayDateKey)
  useEffect(() => {
    const before = previousTodayKey.current
    if (before === todayDateKey) return
    previousTodayKey.current = todayDateKey
    if (selectedDateKey !== before) return
    setSelectedDateKey(todayDateKey)
    if (weekStartKey === resetWeekStartOf(before)) setWeekStartKey(resetWeekStartOf(todayDateKey))
  }, [todayDateKey, selectedDateKey, weekStartKey, setSelectedDateKey, setWeekStartKey])

  const selectDate = useCallback(
    (dateKey: string) => {
      setSelectedDateKey(dateKey)
      const nextMonthOfDay = monthKeyOf(dateKey)
      if (!isWeekly && nextMonthOfDay <= todayMonthKey && nextMonthOfDay >= startWeekFloorMonthKey(todayMonthKey, startDateKey)) {
        setMonthKey(nextMonthOfDay)
      }
    },
    [isWeekly, todayMonthKey, startDateKey, setSelectedDateKey, setMonthKey],
  )

  const movePeriod = useCallback(
    (delta: -1 | 1) => {
      if (isWeekly) {
        const nextWeekStart = getAdjacentPeriodKey('weekly', weekStartKey, delta < 0 ? 'prev' : 'next')
        setWeekStartKey(nextWeekStart)
        // 리셋 주의 시작일이 곧 그 주의 목요일이라 요일을 따로 안 센다.
        setSelectedDateKey(nextWeekStart)
        return
      }
      const nextMonthKey = getAdjacentMonthKey(monthKey, delta)
      setMonthKey(nextMonthKey)
      // 시작 주 목요일이 든 달은 그 목요일부터 고른다. 그 앞의 칸은 누를 수 없어 1일을 고른 채로 두면 볼 수 없는 날이 선다.
      const firstDateKey = `${nextMonthKey}-01`
      const startsMidMonth = earliestDateKey !== null && monthKeyOf(earliestDateKey) === nextMonthKey && earliestDateKey > firstDateKey
      setSelectedDateKey(startsMidMonth ? earliestDateKey : firstDateKey)
    },
    [isWeekly, weekStartKey, monthKey, earliestDateKey, setWeekStartKey, setSelectedDateKey, setMonthKey],
  )

  const goToToday = useCallback(() => {
    setSelectedDateKey(todayDateKey)
    if (isWeekly) setWeekStartKey(resetWeekStartOf(todayDateKey))
    else setMonthKey(todayMonthKey)
  }, [isWeekly, todayDateKey, todayMonthKey, setSelectedDateKey, setWeekStartKey, setMonthKey])

  const showWeekly = useCallback(() => {
    setWeekStartKey(resetWeekStartOf(selectedDateKey))
    setIsWeekly(true)
  }, [selectedDateKey, setWeekStartKey, setIsWeekly])

  const showMonthly = useCallback(() => {
    setMonthKey(monthKeyOf(weekStartKey))
    setIsWeekly(false)
  }, [weekStartKey, setMonthKey, setIsWeekly])

  const showDate = useCallback(
    (dateKey: string) => {
      if (isWeekly) setWeekStartKey(resetWeekStartOf(dateKey))
      selectDate(dateKey)
    },
    [isWeekly, selectDate, setWeekStartKey],
  )

  const monthWeeks = beforeStartOutOfPeriod(buildCalendarMonth(monthKey), earliestDateKey)
  const heatMonthKey = isWeekly ? monthKeyOf(weekStartKey) : monthKey
  return {
    isWeekly,
    monthKey,
    weekStartKey,
    selectedDateKey,
    todayDateKey,
    todayMonthKey,
    weeks: isWeekly ? [buildResetWeek(weekStartKey)] : monthWeeks,
    heatMonthKey,
    heatWeeks: isWeekly ? beforeStartOutOfPeriod(buildCalendarMonth(heatMonthKey), earliestDateKey) : monthWeeks,
    label: isWeekly ? formatBossProfitPeriodLabel('weekly', weekStartKey, now) : formatBossProfitPeriodLabel('monthly', monthKey, now),
    year: isWeekly && weekStartKey.slice(0, 4) !== todayDateKey.slice(0, 4) ? weekStartKey.slice(0, 4) : null,
    isLatest: isLatestPeriod(isWeekly ? 'weekly' : 'monthly', isWeekly ? weekStartKey : monthKey, now),
    isEarliest: isWeekly
      ? weekStartKey <= startWeekFloorWeekKey(todayMonthKey, startDateKey)
      : monthKey <= startWeekFloorMonthKey(todayMonthKey, startDateKey),
    earliestDateKey,
    entryFloorDateKey: dataStartFloorDateKey(todayDateKey, startDateKey),
    selectDate,
    movePeriod,
    goToToday,
    showWeekly,
    showMonthly,
    showDate,
  }
}

/** 시작 주 목요일 앞의 칸을 앞뒤 달 칸으로 바꾼 격자. 그 칸은 금액 · 열지도를 그리지 않고 기간 합에도 안 든다 */
function beforeStartOutOfPeriod(weeks: readonly CalendarWeek[], earliestDateKey: string | null): readonly CalendarWeek[] {
  if (earliestDateKey === null) return weeks
  return weeks.map((week) => week.map((day) => (day.inPeriod && day.dateKey < earliestDateKey ? { ...day, inPeriod: false } : day)))
}
