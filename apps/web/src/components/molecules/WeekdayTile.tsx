import { RESET_WEEKDAYS, dateInWeek } from '@maple-routine/core/features/party-appointments/draft'
import { WEEKDAY_LABELS, shiftDateKey, shortDateLabel } from '@maple-routine/core/lib/calendar'
import { Calendar, Repeat } from 'lucide-react'

import { IconBadge } from '../atoms/IconBadge'

const COLUMNS = RESET_WEEKDAYS.length

/** 고른 요일을 덮는 주황 상자. 자리는 칸 수의 비율이라 잴 필요가 없고, 다른 요일을 누르면 미끄러진다 */
function Thumb({ at, span }: { readonly at: number; readonly span: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 rounded-full bg-accent transition-[left,width] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]"
      style={{ left: `${(at / COLUMNS) * 100}%`, width: `${(span / COLUMNS) * 100}%` }}
    />
  )
}

/** `매주 일요일`. 한 주의 시간을 정할 때는 그 주의 날짜(`11/29 (일)`)고, 자정을 넘으면 다음 날까지 적는다 */
function valueOf(weekday: number, endsNextDay: boolean, weekStart: string | undefined): string {
  if (weekStart === undefined) {
    return endsNextDay ? `매주 ${WEEKDAY_LABELS[weekday]} ~ ${WEEKDAY_LABELS[(weekday + 1) % 7]}요일` : `매주 ${WEEKDAY_LABELS[weekday]}요일`
  }
  const dateKey = dateInWeek(weekStart, weekday)
  return endsNextDay ? `${shortDateLabel(dateKey)} ~ ${shortDateLabel(shiftDateKey(dateKey, 1))}` : shortDateLabel(dateKey)
}

/**
 * 반복 스케줄의 요일 타일. 앱의 `AppointmentWeekdayTile` 과 같다. 시작 · 종료 타일과 같은 머리 아래에 리셋 주 차례(목 → 수)의 요일 일곱이
 * 서고, 고른 요일은 주황 상자다. 누르면 확인 없이 바로 바뀐다.
 *
 * 자정을 넘는 스케줄은 상자가 다음 요일까지 늘어난다. 끝 칸 수요일에서 목요일로 넘어가면 양 끝에 하나씩 둔다. 반복에는 날짜를 적지 않고, 한 주의
 * 시간을 정할 때(`weekStart`)만 값이 그 주의 날짜다.
 *
 * @example <WeekdayTile weekday={6} endsNextDay onChange={pick} />
 */
export function WeekdayTile({
  weekday,
  endsNextDay,
  onChange,
  undecided = false,
  weekStart,
  todayKey,
}: {
  /** 0 = 일요일 */
  readonly weekday: number
  readonly endsNextDay: boolean
  readonly onChange: (weekday: number) => void
  /** 아직 고르지 않은 요일. 값이 회색 `미정` 이고 상자가 없다 */
  readonly undecided?: boolean
  /** 한 주의 시간을 정할 때 그 리셋 주의 첫날. 값이 요일 대신 그 주의 날짜다 */
  readonly weekStart?: string
  /** 이 날보다 앞인 그 주의 요일을 막는다 */
  readonly todayKey?: string
}) {
  const index = RESET_WEEKDAYS.indexOf(weekday)
  const nextWeekday = (weekday + 1) % 7
  const last = COLUMNS - 1
  const merged = endsNextDay && index < last
  const wraps = endsNextDay && index === last
  const filled = (one: number) => !undecided && (one === weekday || (endsNextDay && one === nextWeekday))
  const isPast = (one: number) => weekStart !== undefined && todayKey !== undefined && dateInWeek(weekStart, one) < todayKey

  return (
    <div className="flex h-[105px] min-w-0 flex-1 flex-col justify-between phone:flex-none rounded-[12px] bg-field px-2.5 pt-2 pb-2.5">
      <div className="flex items-center gap-2">
        <IconBadge icon={weekStart === undefined ? Repeat : Calendar} tone="accent" size={32} />
        <span className="flex flex-col">
          <span className="text-xs text-text-muted">요일</span>
          <span className={`text-sm font-bold whitespace-nowrap ${undecided ? 'text-text-muted' : 'text-accent-ink'}`}>
            {undecided ? '미정' : valueOf(weekday, endsNextDay, weekStart)}
          </span>
        </span>
      </div>
      <div role="radiogroup" aria-label="요일" className="relative grid grid-cols-7">
        {undecided ? null : <Thumb at={index} span={merged ? 2 : 1} />}
        {wraps && !undecided ? <Thumb at={0} span={1} /> : null}
        {RESET_WEEKDAYS.map((one) => {
          const selected = !undecided && one === weekday
          const past = isPast(one)
          return (
            <button
              key={one}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={past}
              aria-label={`${WEEKDAY_LABELS[one]}요일`}
              onClick={() => {
                if (!selected) onChange(one)
              }}
              className={`relative flex h-[30px] items-center justify-center rounded-full text-xs ${
                filled(one) ? 'font-bold text-on-accent' : past ? 'text-text opacity-40' : 'text-text hover:bg-hover'
              }`}
            >
              {WEEKDAY_LABELS[one]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
