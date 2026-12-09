/**
 * 시 · 분 휠 molecule 의 브라우저 판. 앱의 휠 피커 라이브러리는 RN 에서만 돌아서, 고른 값에 멈춘 한 장면을 그린다.
 *
 * 앱은 휠마다 칸 셋이 보인다. 가운데 칸은 바로 서고, 위아래 칸은 원통에 붙어 45° 기울고 옅다. 기울기 · 옅기 · 밀림은 라이브러리가 칸 셋에
 * 주는 값 그대로다. 시 · 분 값과 날짜 열의 움직임은 앱과 같은 core 함수와 계산으로 정한다
 */
import { HOUR_VALUES, hoursFrom, minuteValues, snapMinute } from '@maple-routine/core/lib/time-wheel-values'

import type { DayColumnProps } from '../../../src/components/molecules/TimeWheel/DayColumn'
import type { TimeWheelProps } from '../../../src/components/molecules/TimeWheel/TimeWheel'
import { View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { Text } from '../atoms/Text'

/** 가운데 칸 높이와 휠 폭. 앱 부품과 같은 값 */
const ITEM_HEIGHT = 32
const COLUMN_WIDTH = 56
// 3D 원통 휠의 실제 높이와 이웃 줄 자리. 라이브러리가 칸을 45° 씩 기울여 그려서 칸 높이의 배수가 아니다
const PICKER_HEIGHT = ITEM_HEIGHT * (1 + Math.SQRT2)
const NEAR_ROW_Y = (ITEM_HEIGHT * (1 + Math.SQRT1_2)) / 2
const FAR_ROW_Y = ITEM_HEIGHT * (0.5 + Math.SQRT1_2)
/** 이웃 칸이 원통에서 기운 만큼 가운데 쪽으로 붙는 거리와 그 칸의 불투명도. 라이브러리가 칸 셋 휠에 주는 값 */
const NEIGHBOR_SHIFT = (ITEM_HEIGHT - ITEM_HEIGHT * Math.SQRT1_2) / 2
const NEIGHBOR_OPACITY = 0.2

/** 날짜 열의 글자와 시 열 사이, 가운데 띠 왼쪽 끝과 글자 사이. 앱 부품과 같은 값 */
const DAY_COLUMN_GAP = 4
const DAY_COLUMN_INSET = 8

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** 라이브러리 `interpolate` 의 `clamp` 와 같은 세 점 보간 */
function between(at: number, input: readonly [number, number, number], output: readonly [number, number, number]): number {
  if (at <= input[0]) return output[0]
  if (at >= input[2]) return output[2]
  const index = at < input[1] ? 0 : 1
  const share = (at - input[index]!) / (input[index + 1]! - input[index]!)
  return output[index]! + (output[index + 1]! - output[index]!) * share
}

interface WheelItem {
  readonly value: number
  readonly label: string
  readonly disabled: boolean
}

/** 고른 칸에 멈춘 휠 한 열. 가운데와 위아래 칸만 그린다. 그보다 먼 칸은 라이브러리에서도 보이지 않는다 */
function WheelColumn(props: { items: readonly WheelItem[]; value: number }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const selected = Math.max(0, props.items.findIndex((item) => item.value === props.value))
  const center = (PICKER_HEIGHT - ITEM_HEIGHT) / 2
  const rows = [-1, 0, 1].flatMap((step) => {
    const item = props.items[selected + step]
    return item === undefined ? [] : [{ step, item }]
  })
  return (
    <View style={{ width: COLUMN_WIDTH, height: PICKER_HEIGHT, overflow: 'hidden' }}>
      {rows.map(({ step, item }) => (
        <View
          key={item.value}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: center + step * ITEM_HEIGHT,
            height: ITEM_HEIGHT,
            justifyContent: 'center',
            opacity: step === 0 ? undefined : NEIGHBOR_OPACITY,
            transform: step === 0 ? undefined : `translateY(${-step * NEIGHBOR_SHIFT}px) rotateX(${step * 45}deg)`,
          }}
        >
          <Text
            style={{ color: item.disabled ? definition.textDisabled : definition.text, fontSize: 18, fontWeight: '600', textAlign: 'center' }}
          >
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** 브라우저에는 휠 스크롤이 없어 아무것도 받아 오지 않는 다리 */
export function ScrollOffsetBridge(): null {
  return null
}

/**
 * 시 휠 왼쪽의 날짜 열. 앱은 시 휠의 스크롤 값을 따라 움직이고, 여기서는 고른 시의 스크롤 값(px)을 받아 그 자리에 멈춘다
 * @example <DayColumn offset={hourIndex * 32} boundary={3} today="금요일" next="토요일" itemHeight={32} pickerHeight={77.25} nearY={27.3} farY={38.6} />
 */
export function DayColumn(props: Omit<DayColumnProps, 'offset'> & { offset: number | null }): React.JSX.Element {
  const { offset, boundary, itemHeight: h, nearY, farY } = props
  const range = (from: number): [number, number, number] => [(boundary + from) * h, (boundary + from + 1) * h, (boundary + from + 2) * h]
  const motion =
    offset === null || boundary <= 0
      ? null
      : {
          nextY: between(offset, range(-2), [farY, nearY, 0]),
          nextOpacity: between(offset, range(-2), [0, 0.45, 1]),
          todayY: between(offset, range(-1), [0, -nearY, -farY]),
          todayOpacity: between(offset, range(-1), [1, 0.45, 0]),
        }

  const slot = { position: 'absolute' as const, left: DAY_COLUMN_INSET, right: DAY_COLUMN_GAP, top: (props.pickerHeight - h) / 2, height: h }
  // 앱은 줄 높이를 칸 높이로 두어 휠 숫자와 같은 줄에 세운다. 여기서는 칸 높이 상자의 세로 가운데에 세운다
  const label = (text: string): React.JSX.Element => (
    <View style={{ height: h, justifyContent: 'center' }}>
      <Text className="text-right text-11 text-text-muted" numberOfLines={1}>
        {text}
      </Text>
    </View>
  )
  return (
    <View
      testID="day-column"
      aria-hidden
      style={{ height: props.pickerHeight, overflow: 'hidden', paddingLeft: DAY_COLUMN_INSET, paddingRight: DAY_COLUMN_GAP }}
    >
      {/* 자리 잡기 줄. 높이 0 · 안 보이는 두 글자가 열 폭을 둘 중 긴 것에 맞춘다 */}
      <View testID="day-column-sizer" style={{ height: 0, opacity: 0 }}>
        {label(props.today)}
        {label(props.next)}
      </View>
      <View style={slot}>
        <View style={motion === null ? undefined : { transform: `translateY(${motion.todayY}px)`, opacity: motion.todayOpacity }}>{label(props.today)}</View>
      </View>
      {motion !== null && (
        <View style={slot}>
          <View style={{ transform: `translateY(${motion.nextY}px)`, opacity: motion.nextOpacity }}>{label(props.next)}</View>
        </View>
      )}
    </View>
  )
}

export function TimeWheel(props: TimeWheelProps): React.JSX.Element {
  // 단위가 붙으면 길이(`1 시간`)라 앞의 0 을 안 채운다. 시각(`09:30`)일 때만 채운다
  const padHour = props.units === undefined
  const { firstHour, dayLabels, isDisabled, step } = props
  const minute = snapMinute(props.minute, step)
  const hourValues = firstHour === undefined ? HOUR_VALUES : hoursFrom(firstHour)
  const hours = hourValues.map((value) => ({
    value,
    label: padHour ? pad(value) : String(value),
    // 그 시의 모든 분이 막혔을 때만 시를 흐린다
    disabled: isDisabled !== undefined && minuteValues(step).every((one) => isDisabled(value, one)),
  }))
  const minutes = minuteValues(step).map((value) => ({ value, label: pad(value), disabled: isDisabled?.(props.hour, value) === true }))
  const boundary = hours.findIndex((item) => item.value === 0)

  return (
    <View className="flex-row items-center justify-center">
      {/* 두 열을 가로지르는 가운데 띠. 휠이 칸 수 × 칸 높이보다 낮아서 위 끝이 아니라 가운데에 맞춘다 */}
      <View
        pointerEvents="none"
        className="absolute left-0 right-0 bg-card-body"
        style={{ top: '50%', marginTop: -ITEM_HEIGHT / 2, height: ITEM_HEIGHT, borderRadius: 10 }}
      />
      {dayLabels !== undefined && (
        <DayColumn
          offset={Math.max(0, hours.findIndex((item) => item.value === props.hour)) * ITEM_HEIGHT}
          boundary={boundary}
          today={dayLabels.today}
          next={dayLabels.next}
          itemHeight={ITEM_HEIGHT}
          pickerHeight={PICKER_HEIGHT}
          nearY={NEAR_ROW_Y}
          farY={FAR_ROW_Y}
        />
      )}
      <WheelColumn items={hours} value={props.hour} />
      {props.units === undefined ? (
        <Text className="mx-1 text-lg font-semibold text-text">:</Text>
      ) : (
        <Text className="text-xs text-text-muted">{props.units.hour}</Text>
      )}
      <WheelColumn items={minutes} value={minute} />
      {props.units !== undefined && <Text className="text-xs text-text-muted">{props.units.minute}</Text>}
    </View>
  )
}
