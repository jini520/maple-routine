import { RESET_WEEKDAYS } from '@maple-routine/core/features/party-appointments/draft'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import { Repeat } from 'lucide-react'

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

/**
 * 반복 스케줄의 요일 타일. 앱의 `AppointmentWeekdayTile` 과 같다. 시작 · 종료 타일과 같은 머리 아래에 리셋 주 차례(목 → 수)의 요일 일곱이
 * 서고, 고른 요일은 주황 상자다. 누르면 확인 없이 바로 바뀐다.
 *
 * 자정을 넘는 스케줄은 상자가 다음 요일까지 늘어난다. 끝 칸 수요일에서 목요일로 넘어가면 양 끝에 하나씩 둔다. 날짜는 적지 않는다.
 *
 * @example <WeekdayTile weekday={6} endsNextDay onChange={pick} />
 */
export function WeekdayTile({
  weekday,
  endsNextDay,
  onChange,
}: {
  /** 0 = 일요일 */
  readonly weekday: number
  readonly endsNextDay: boolean
  readonly onChange: (weekday: number) => void
}) {
  const index = RESET_WEEKDAYS.indexOf(weekday)
  const nextWeekday = (weekday + 1) % 7
  const last = COLUMNS - 1
  const merged = endsNextDay && index < last
  const wraps = endsNextDay && index === last
  const filled = (one: number) => one === weekday || (endsNextDay && one === nextWeekday)
  const value = endsNextDay ? `매주 ${WEEKDAY_LABELS[weekday]} ~ ${WEEKDAY_LABELS[nextWeekday]}요일` : `매주 ${WEEKDAY_LABELS[weekday]}요일`

  return (
    <div className="flex h-[105px] min-w-0 flex-1 flex-col justify-between rounded-[12px] bg-field px-2.5 pt-2 pb-2.5">
      <div className="flex items-center gap-2">
        <IconBadge icon={Repeat} tone="accent" size={32} />
        <span className="flex flex-col">
          <span className="text-xs text-text-muted">요일</span>
          <span className="text-sm font-bold whitespace-nowrap text-accent-ink">{value}</span>
        </span>
      </div>
      <div role="radiogroup" aria-label="요일" className="relative grid grid-cols-7">
        <Thumb at={index} span={merged ? 2 : 1} />
        {wraps ? <Thumb at={0} span={1} /> : null}
        {RESET_WEEKDAYS.map((one) => {
          const selected = one === weekday
          return (
            <button
              key={one}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${WEEKDAY_LABELS[one]}요일`}
              onClick={() => {
                if (!selected) onChange(one)
              }}
              className={`relative flex h-[30px] items-center justify-center rounded-full text-xs ${
                filled(one) ? 'font-bold text-on-accent' : 'text-text hover:bg-hover'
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
