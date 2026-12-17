/**
 * 반복 약속 요일 타일의 브라우저 판. 시작 · 종료 타일과 같은 머리 아래에 요일 일곱의 세그먼트가 선다. 고른 요일 상자는 미끄러지지
 * 않고 고른 칸 자리에 멈춘 장면이다. 칸이 같은 폭이라 상자 자리는 칸 차례의 비율로 정한다. 자정을 넘는 약속은 상자가 다음 요일까지
 * 늘어나고, 끝 칸 수요일에서 넘어가면 맨 앞 칸에 상자를 하나 더 둔다
 */
import { RESET_WEEKDAYS } from '@maple-routine/core/features/party-appointments/draft'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'

import type { AppointmentWeekdayTileProps } from '../../../src/app/party-appointments/AppointmentWeekdayTile'
import { Pressable, View } from '../../native'
import { RepeatIcon } from '../../parts/atoms/Icon'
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

export function AppointmentWeekdayTile(props: AppointmentWeekdayTileProps): React.JSX.Element {
  const index = RESET_WEEKDAYS.indexOf(props.weekday)
  const nextWeekday = (props.weekday + 1) % 7
  const lastIndex = RESET_WEEKDAYS.length - 1
  const merged = props.endsNextDay && index < lastIndex
  const wraps = props.endsNextDay && index === lastIndex
  const filled = (weekday: number): boolean => weekday === props.weekday || (props.endsNextDay && weekday === nextWeekday)
  const value = props.endsNextDay
    ? `매주 ${WEEKDAY_LABELS[props.weekday]} ~ ${WEEKDAY_LABELS[nextWeekday]}요일`
    : `매주 ${WEEKDAY_LABELS[props.weekday]}요일`

  return (
    <View className="flex-1 gap-2 rounded-xl bg-surface px-3 pb-3 pt-2.5">
      <View className="flex-row items-center gap-2.5">
        <IconBadge icon={RepeatIcon} size={32} />
        <View>
          <Text className="text-xs text-text-muted">요일</Text>
          <Text className="text-sm font-semibold text-primary-ink">{value}</Text>
        </View>
      </View>
      <View className="rounded-full bg-surface p-0.5">
        <View className="relative flex-row">
          <Thumb testID="weekday-thumb" from={index} count={merged ? 2 : 1} />
          {wraps && <Thumb testID="weekday-thumb-wrap" from={0} count={1} />}
          {RESET_WEEKDAYS.map((weekday) => {
            const selected = weekday === props.weekday
            const label = WEEKDAY_LABELS[weekday]
            return (
              <Pressable
                key={weekday}
                role="button"
                aria-label={`${label}요일`}
                onPress={() => {
                  if (!selected) props.onChange(weekday)
                }}
                className="h-[30px] flex-1 items-center justify-center rounded-full"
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
