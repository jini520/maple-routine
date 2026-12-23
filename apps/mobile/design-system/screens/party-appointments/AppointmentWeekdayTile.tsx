/**
 * 반복 약속 요일 타일의 브라우저 판. 시작 · 종료 타일과 같은 머리 아래에 요일 일곱의 세그먼트가 선다. 고른 요일 상자는 미끄러지지
 * 않고 고른 칸 자리에 멈춘 장면이다. 칸이 같은 폭이라 상자 자리는 칸 차례의 비율로 정한다. 자정을 넘는 약속은 상자가 다음 요일까지
 * 늘어나고, 끝 칸 수요일에서 넘어가면 맨 앞 칸에 상자를 하나 더 둔다. 한 주의 시간을 정할 때는 값이 그 주의 날짜고, 고르기 전에는 상자 없이
 * 회색 `미정` 이다
 */
import { RESET_WEEKDAYS, dateInWeek } from '@maple-routine/core/features/party-appointments/draft'
import { WEEKDAY_LABELS, shiftDateKey, shortDateLabel } from '@maple-routine/core/lib/calendar'

import type { AppointmentWeekdayTileProps } from '../../../src/app/party-appointments/AppointmentWeekdayTile'
import { Pressable, View } from '../../native'
import { CalendarIcon, RepeatIcon } from '../../parts/atoms/Icon'
import { IconBadge } from '../../parts/atoms/IconBadge'
import { Text } from '../../parts/atoms/Text'

export type { AppointmentWeekdayTileProps } from '../../../src/app/party-appointments/AppointmentWeekdayTile'

/** 칸 `from` 부터 `count` 칸을 덮는 상자 */
function Thumb(props: { from: number; count: number; testID: string }): React.JSX.Element {
  const slot = 100 / RESET_WEEKDAYS.length
  return (
    <View
      testID={props.testID}
      className="absolute bottom-0 top-0 rounded-full bg-primary"
      style={{ left: `${props.from * slot}%`, width: `${props.count * slot}%` }}
    />
  )
}

/** `매주 일요일`. 한 주의 시간을 정할 때는 그 주의 날짜(`11/29 (일)`)고, 자정을 넘으면 다음 날까지 적는다 */
function valueOf(props: AppointmentWeekdayTileProps): string {
  const { weekday, weekStart, endsNextDay } = props
  if (weekStart === undefined) {
    return endsNextDay ? `매주 ${WEEKDAY_LABELS[weekday]} ~ ${WEEKDAY_LABELS[(weekday + 1) % 7]}요일` : `매주 ${WEEKDAY_LABELS[weekday]}요일`
  }
  const dateKey = dateInWeek(weekStart, weekday)
  return endsNextDay ? `${shortDateLabel(dateKey)} ~ ${shortDateLabel(shiftDateKey(dateKey, 1))}` : shortDateLabel(dateKey)
}

export function AppointmentWeekdayTile(props: AppointmentWeekdayTileProps): React.JSX.Element {
  const index = RESET_WEEKDAYS.indexOf(props.weekday)
  const nextWeekday = (props.weekday + 1) % 7
  const lastIndex = RESET_WEEKDAYS.length - 1
  const merged = props.endsNextDay && index < lastIndex
  const wraps = props.endsNextDay && index === lastIndex
  const undecided = props.undecided === true
  const filled = (weekday: number): boolean => !undecided && (weekday === props.weekday || (props.endsNextDay && weekday === nextWeekday))
  const { weekStart, todayKey } = props
  const isPast = (weekday: number): boolean => weekStart !== undefined && todayKey !== undefined && dateInWeek(weekStart, weekday) < todayKey

  return (
    <View className="flex-1 gap-2 rounded-xl bg-surface px-3 pb-3 pt-2.5">
      <View className="flex-row items-center gap-2.5">
        <IconBadge icon={weekStart === undefined ? RepeatIcon : CalendarIcon} size={32} />
        <View>
          <Text className="text-xs text-text-muted">요일</Text>
          <Text className={`text-sm font-semibold ${undecided ? 'text-text-disabled' : 'text-primary-ink'}`}>{undecided ? '미정' : valueOf(props)}</Text>
        </View>
      </View>
      <View className="rounded-full bg-surface p-0.5">
        <View className="relative flex-row">
          {!undecided && <Thumb testID="weekday-thumb" from={index} count={merged ? 2 : 1} />}
          {!undecided && wraps && <Thumb testID="weekday-thumb-wrap" from={0} count={1} />}
          {RESET_WEEKDAYS.map((weekday) => {
            const selected = !undecided && weekday === props.weekday
            const past = isPast(weekday)
            const label = WEEKDAY_LABELS[weekday]
            return (
              <Pressable
                key={weekday}
                role="button"
                aria-label={`${label}요일`}
                disabled={props.disabled === true || past}
                onPress={() => {
                  if (!selected) props.onChange(weekday)
                }}
                className={`h-[30px] flex-1 items-center justify-center rounded-full ${past && !filled(weekday) ? 'opacity-40' : ''}`}
              >
                <Text className={`text-xs ${filled(weekday) ? 'font-semibold text-on-primary' : 'text-text'}`}>{label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    </View>
  )
}
