/**
 * 반복 약속의 요일 타일. 시작 · 종료 타일과 같은 머리(아이콘 원 · 라벨 · 주황 값) 아래에 요일 일곱의 세그먼트가 선다.
 *
 * 순서는 리셋 주(목 → 수)이고 고른 요일은 꽉 찬 주황 상자에 흰 글자다. 누르면 확인 없이 바로 바뀐다.
 * 자정을 넘는 약속은 상자가 다음 요일까지 한 알약으로 늘어난다. 끝 칸 수요일에서 목요일로 넘어가면 이웃이 아니라 양 끝에 하나씩 둔다.
 * 반복에는 날짜를 적지 않는다. 반복이 언제부터 서는지는 시트가 요일 · 시각에서 낸다. 한 주의 시간을 정할 때(`weekStart`)만 값이
 * 그 주의 날짜다.
 */
import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { CalendarIcon, IconBadge, RepeatIcon, Text } from '../../components/atoms'
import { RESET_WEEKDAYS, dateInWeek } from '@maple-routine/core/features/party-appointments/draft'
import { WEEKDAY_LABELS, shortDateLabel, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { useThemeAppearance } from '../../theme/context'

/** 상자는 정적 스타일과 애니메이션 스타일을 한 배열로 받는다. NativeWind 의 Animated.View 에 주면 정적 쪽이 사라진다 */
const AnimatedBox = Animated.createAnimatedComponent(View)

/** 앱의 세그먼트 상자와 같은 미끄러짐 */
const SLIDE_MS = 200
const EASE = Easing.bezier(0.32, 0.72, 0, 1)

interface Slot {
  x: number
  width: number
}

export interface AppointmentWeekdayTileProps {
  /** 0 = 일요일 */
  weekday: number
  /** 자정을 넘는 약속. 값이 다음 요일까지 적히고 그 요일 글자 아래에 점이 붙는다 */
  endsNextDay: boolean
  onChange: (weekday: number) => void
  /** 아직 고르지 않은 요일. 값이 회색 `미정` 이고 상자가 없다 */
  undecided?: boolean
  /** 한 주의 시간을 정할 때 그 리셋 주의 첫날. 값이 요일 대신 그 주의 날짜다 */
  weekStart?: string
  /** 이 날보다 앞인 그 주의 요일을 막는다 */
  todayKey?: string
  /** 모든 요일을 누를 수 없다 */
  disabled?: boolean
}

/** `매주 일요일`. 한 주의 시간을 정할 때는 그 주의 날짜(`11/29 (일)`)고, 자정을 넘으면 다음 날까지 적는다 */
function valueOf(props: AppointmentWeekdayTileProps): string {
  const { weekday, weekStart, endsNextDay } = props
  if (weekStart === undefined) {
    return endsNextDay
      ? `매주 ${WEEKDAY_LABELS[weekday]} ~ ${WEEKDAY_LABELS[(weekday + 1) % 7]}요일`
      : `매주 ${WEEKDAY_LABELS[weekday]}요일`
  }
  const dateKey = dateInWeek(weekStart, weekday)
  return endsNextDay ? `${shortDateLabel(dateKey)} ~ ${shortDateLabel(shiftDateKey(dateKey, 1))}` : shortDateLabel(dateKey)
}

export function AppointmentWeekdayTile(props: AppointmentWeekdayTileProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const reduceMotion = useReducedMotion()
  const [slots, setSlots] = useState<readonly (Slot | undefined)[]>([])
  const index = RESET_WEEKDAYS.indexOf(props.weekday)
  const nextWeekday = (props.weekday + 1) % 7
  const lastIndex = RESET_WEEKDAYS.length - 1
  const undecided = props.undecided === true
  // 다음 요일이 바로 오른쪽 칸이면 상자를 늘려 합친다. 끝 칸에서 넘어가면 맨 앞 칸에 상자를 하나 더 둔다.
  const merged = props.endsNextDay && index < lastIndex
  const wraps = props.endsNextDay && index === lastIndex
  const from = slots[index]
  const to = merged ? slots[index + 1] : from

  const x = useSharedValue(0)
  const width = useSharedValue(0)
  /** 처음 자리를 잡기 전에는 안 보인다. 0 폭으로 그리면 왼쪽 끝에 실선 하나가 번쩍인다 */
  const visible = useSharedValue(0)
  const placed = useRef(false)
  useEffect(() => {
    // 고르기 전에는 자리를 안 잡는다. 잡아 두면 처음 고른 요일로 상자가 다른 요일에서 달려온다.
    if (undecided || from === undefined || to === undefined) return
    const targetWidth = to.x + to.width - from.x
    // 처음 서는 자리에서는 안 미끄러진다. 열자마자 왼쪽 끝에서 달려오면 안 누른 이동으로 보인다.
    if (!placed.current || reduceMotion) {
      x.value = from.x
      width.value = targetWidth
      visible.value = 1
      placed.current = true
      return
    }
    x.value = withTiming(from.x, { duration: SLIDE_MS, easing: EASE })
    width.value = withTiming(targetWidth, { duration: SLIDE_MS, easing: EASE })
  }, [undecided, from, to, reduceMotion, visible, width, x])
  const thumbStyle = useAnimatedStyle(() => ({
    opacity: visible.value,
    width: width.value,
    transform: [{ translateX: x.value }],
  }))

  function measure(at: number, slot: Slot): void {
    setSlots((current) => {
      const known = current[at]
      if (known?.x === slot.x && known.width === slot.width) return current
      const next = [...current]
      next[at] = slot
      return next
    })
  }

  const filled = (weekday: number): boolean =>
    !undecided && (weekday === props.weekday || (props.endsNextDay && weekday === nextWeekday))
  const thumbBase = { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 999, backgroundColor: definition.primary } as const
  const { weekStart, todayKey } = props
  const isPast = (weekday: number): boolean =>
    weekStart !== undefined && todayKey !== undefined && dateInWeek(weekStart, weekday) < todayKey

  return (
    <View className="flex-1 gap-2 rounded-xl bg-surface px-3 pb-3 pt-2.5">
      <View className="flex-row items-center gap-2.5">
        <IconBadge icon={weekStart === undefined ? RepeatIcon : CalendarIcon} size={32} />
        <View>
          <Text className="text-xs text-text-muted">요일</Text>
          <Text className={`text-sm font-semibold ${undecided ? 'text-text-disabled' : 'text-primary-ink'}`}>
            {undecided ? '미정' : valueOf(props)}
          </Text>
        </View>
      </View>
      <View className="rounded-full bg-surface p-0.5">
        {/* 상자와 칸은 테두리도 여백도 없는 같은 부모 안이어야 잰 자리가 맞는다. */}
        <View className="flex-row">
          {!undecided && <AnimatedBox testID="weekday-thumb" pointerEvents="none" style={[thumbBase, thumbStyle]} />}
          {!undecided && wraps && (
            <View
              testID="weekday-thumb-wrap"
              pointerEvents="none"
              style={[
                thumbBase,
                { opacity: slots[0] === undefined ? 0 : 1, width: slots[0]?.width ?? 0, transform: [{ translateX: slots[0]?.x ?? 0 }] },
              ]}
            />
          )}
          {RESET_WEEKDAYS.map((weekday, at) => {
            const selected = !undecided && weekday === props.weekday
            const past = isPast(weekday)
            const label = WEEKDAY_LABELS[weekday]
            return (
              <Pressable
                key={weekday}
                role="button"
                aria-label={`${label}요일`}
                aria-selected={selected}
                disabled={props.disabled === true || past}
                onLayout={(event) => measure(at, event.nativeEvent.layout)}
                onPress={() => {
                  if (!selected) props.onChange(weekday)
                }}
                className={`h-[30px] flex-1 items-center justify-center rounded-full ${past && !filled(weekday) ? 'opacity-40' : ''}`}
              >
                {/* 글자색은 상자를 안 기다린다. 기다리면 누른 칸이 그동안 안 눌린 것처럼 보인다. */}
                <Text className={`text-xs ${filled(weekday) ? 'font-semibold text-on-primary' : 'text-text'}`}>
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    </View>
  )
}
