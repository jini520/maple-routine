'use client'

import { WEEKDAY_LABELS, formatDayLabel, heatLevel, type CalendarAmounts, type CalendarWeek } from '@maple-routine/core/lib/calendar'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'

import { useFrame } from '../../frame/use-frame'
import type { FrameKind } from '../../frame/frame-boot'

/** 단계 → 불투명도. 앱 격자와 같은 값이다. 0 단계가 정확히 0 이어야 안 적은 날이 안 칠해진다 */
const HEAT_OPACITY: readonly number[] = [0, 0.1, 0.2, 0.3, 0.42]

const NO_AMOUNTS = { incomeMeso: 0, expenseMeso: 0 } as const

/**
 * 칸의 배치. 넓은 폭은 금액이 날짜 원 오른쪽 끝에, 중간 폭은 날짜 아래 가운데에 선다. 좁은 폭은 앱과 같이 날짜 아래 9 글자다. 일곱 칸이
 * 좁아지면 원 옆에 금액이 설 자리가 없다.
 */
const CELL_CLASS: Record<FrameKind, { readonly cell: string; readonly amounts: string }> = {
  wide: { cell: 'items-start gap-1.5 py-2 pr-2.5 pl-2 text-left', amounts: 'min-w-0 flex-1 self-stretch text-right text-sm font-bold' },
  mid: { cell: 'flex-col items-center gap-0.5 py-2', amounts: 'w-full px-1 text-center text-xs font-bold whitespace-nowrap' },
  phone: { cell: 'flex-col items-center pt-1 pb-1.5', amounts: '-mt-0.5 w-full text-center text-9 leading-3 whitespace-nowrap' },
}

/** 빈 금액 줄. 글자 없는 줄은 높이가 0 이 되어 칸 높이가 날마다 흔들린다 */
const BLANK = ' '

/**
 * 가계부 달력. 앱의 `CalendarGrid` 와 같은 칸(날짜 원 · 수입 · 지출 두 줄 · 열지도)을 본문 폭에 놓는다. 금액의 자리와 크기는 폭 구간마다
 * 다르다(`CELL_CLASS`). `weeks` 에 주 하나만 넘기면 주간 격자다.
 *
 * 앞뒤 달 칸도 눌린다. 달을 옮길지는 받는 쪽이 정한다. 보이는 가장 이른 날(`earliestDateKey`) 앞의 칸은 누르지 못한다. 앞뒤 달 칸은 금액 · 열지도 없이 흐린 날짜만 선다. 그 돈은 기간 합계에도 열지도
 * 기준에도 안 들어가서, 칸에만 남으면 `11월` 아래 10월 숫자가 선다.
 *
 * @example <CalendarGrid weeks={period.weeks} selectedDateKey={…} todayDateKey={…} amounts={…} incomeMax={…} onSelectDate={selectDate} />
 */
export function CalendarGrid({
  weeks,
  selectedDateKey,
  todayDateKey,
  amounts,
  weekdayLabels = WEEKDAY_LABELS,
  incomeMax,
  earliestDateKey,
  onSelectDate,
}: {
  readonly weeks: readonly CalendarWeek[]
  readonly selectedDateKey: string
  readonly todayDateKey: string
  readonly amounts: CalendarAmounts
  /** 요일 머리. 기본은 월간의 일 ~ 토, 주간은 목 ~ 수를 넘긴다 */
  readonly weekdayLabels?: readonly string[]
  /** 열지도 기준선. 주간이 받은 이레로 기준을 내면 7칸 중 하나는 언제나 가장 진해져 기본값을 두지 않는다 */
  readonly incomeMax: number
  /** 보이는 가장 이른 날. 그 앞의 칸은 누르지 못한다. 흐리게 그리는 것은 `weeks` 의 `inPeriod` 가 정한다 */
  readonly earliestDateKey?: string | null
  readonly onSelectDate: (dateKey: string) => void
}) {
  const layout = CELL_CLASS[useFrame()]
  return (
    <div className="flex flex-col">
      <div className="flex text-center text-xs text-text-muted">
        {weekdayLabels.map((label) => (
          <span key={label} className="min-w-0 flex-1">
            {label}
          </span>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]?.dateKey} className="flex">
          {week.map((day) => {
            const selected = day.dateKey === selectedDateKey
            const today = day.dateKey === todayDateKey
            const dayAmounts = day.inPeriod ? (amounts[day.dateKey] ?? NO_AMOUNTS) : NO_AMOUNTS
            const heat = HEAT_OPACITY[heatLevel(dayAmounts.incomeMeso, incomeMax)] ?? 0
            const beforeEarliest = earliestDateKey != null && day.dateKey < earliestDateKey
            return (
              <button
                key={day.dateKey}
                type="button"
                // 오늘은 이름으로도 갈린다. 채움과 테두리 차이는 스크린리더에 안 들린다.
                aria-label={today ? `${formatDayLabel(day.dateKey)} 오늘` : formatDayLabel(day.dateKey)}
                aria-pressed={selected}
                data-calendar-day={day.dateKey}
                disabled={beforeEarliest}
                onClick={() => onSelectDate(day.dateKey)}
                className={`group relative flex min-w-0 flex-1 ${layout.cell}`}
              >
                {/* 열지도 바탕. 네 방향으로 같은 만큼 물러나야 칠해진 날이 세로로 붙지 않는다. 커서를 올리면 바탕 밑에 옅은 칸이 선다 */}
                <span aria-hidden="true" className={`absolute inset-0.5 rounded-lg ${beforeEarliest ? '' : 'group-hover:bg-hover'}`} />
                <span aria-hidden="true" data-heat={heat} className="absolute inset-0.5 rounded-lg bg-accent" style={{ opacity: heat }} />
                {/* 오늘과 고른 날은 같은 칸일 수 있어 나눈다. 채움이 고른 날, 테두리가 오늘이다 */}
                <span
                  className={`relative flex size-6 shrink-0 items-center justify-center rounded-full text-xs tabular-nums ${
                    selected
                      ? 'bg-accent font-bold text-on-accent'
                      : `${today ? 'border border-accent' : ''} ${day.inPeriod ? 'text-text' : 'text-text-subtle'}`
                  }`}
                >
                  {day.day}
                </span>
                <span className={`relative flex flex-col tabular-nums ${layout.amounts}`}>
                  <span className="truncate text-rise">{dayAmounts.incomeMeso > 0 ? `+${formatMesoCompact(dayAmounts.incomeMeso)}` : BLANK}</span>
                  <span className="truncate text-fall">{dayAmounts.expenseMeso > 0 ? `−${formatMesoCompact(dayAmounts.expenseMeso)}` : BLANK}</span>
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
