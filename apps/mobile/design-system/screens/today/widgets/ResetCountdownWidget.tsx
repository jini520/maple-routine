/**
 * 위젯 6 의 브라우저 판. 일일 · 주간 초기화까지 남은 시간을 그리는 타일.
 *
 * 캔버스는 한 장면이라 시계를 읽지 않고, 뷰모델이 장면의 시각 기준으로 센 `remainingMs` 를 그대로 그린다. 임박을 색으로 말하지
 * 않는다. 이 앱에 경고 축이 없어 `error` 를 빌리면 실패의 뜻이 흐려진다.
 *
 * 월간은 그리지 않는다. 대개 멀어 지금 급한 것이 아니다. 두 줄은 `card-inset` 칸 하나에 묶는다.
 *
 * 태블릿은 글자 두 줄 대신 숫자 타일이다. 세로는 카드 안에 `일일` · `주간` 을 나란히 두고, 가로는 대표 캐릭터 줄 오른쪽에 카드 없이
 * 선다. 배경 그림 위에 바로 놓여서 가로의 타일은 카드 색이다.
 */

import type { ResetCountdown } from '@maple-routine/core/features/today/view-model'

import { countdownTilesOf } from '../../../../src/app/today/widgets/countdown-tiles'
import type { WidgetProps } from '../../../../src/app/today/widgets/types'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { useDesignLayout } from '../../../device'
import { View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'

const TITLE = '초기화까지'

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

const SECOND_MS = 1000

/**
 * 분 미만은 0분 이 아니다. 아직 안 왔다는 사실이 0 으로 읽히면 안 된다.
 *
 * 초를 그리는 곳에서는 안 쓴다. `43초` 가 그 말을 직접 한다.
 */
const IMMINENT = '1분 미만'

/**
 * 얼마나 잘게 그리나.
 *
 * - `'second'`. `12시간 34분 56초`. 일일만.
 * - `'minute'`. 위 두 단위(`2일 5시간` · `12시간 34분` · `43분`).
 */
type Granularity = 'second' | 'minute'

type CycleKey = 'daily' | 'weekly'

const CYCLE_LABEL: Record<CycleKey, string> = {
  daily: '일일',
  weekly: '주간',
}

/**
 * 남은 시간. 잘기는 `granularity` 가 정한다(위 타입).
 *
 * 앞의 0 단위는 뗀다: `43분 12초` 이지 `0시간 43분 12초` 가 아니다.
 */
function formatResetRemaining(remainingMs: number, granularity: Granularity): string {
  const clamped = Math.max(0, remainingMs)
  const days = Math.floor(clamped / DAY_MS)
  const hours = Math.floor((clamped % DAY_MS) / HOUR_MS)
  const minutes = Math.floor((clamped % HOUR_MS) / MINUTE_MS)

  if (granularity === 'second') {
    const seconds = Math.floor((clamped % MINUTE_MS) / SECOND_MS)
    // 일일은 24시간을 안 넘어 **일** 이 설 자리가 없다. 그래도 넘어오면 시간으로 합쳐 말한다.
    const totalHours = days * 24 + hours
    if (totalHours > 0) return `${totalHours}시간 ${minutes}분 ${seconds}초`
    if (minutes > 0) return `${minutes}분 ${seconds}초`
    return `${seconds}초`
  }

  if (clamped < MINUTE_MS) return IMMINENT

  if (days > 0) return `${days}일 ${hours}시간`
  if (hours > 0) return `${hours}시간 ${minutes}분`
  return `${minutes}분`
}

/**
 * 한 줄. 라벨과 값이 한 줄에 서고, 값이 오른쪽 끝에 붙는다(세로로 훑을 때 숫자가 같은 x 에 온다).
 *
 * 값의 `className` 이 남은 시간에 따라 갈리지 않는다. 임박을 색으로 말하지 않는 것이 이 타일의 규칙이다.
 */
function Row(props: { cycle: CycleKey; countdown: ResetCountdown }): React.JSX.Element {
  return (
    <View testID={`reset-row-${props.cycle}`} className="flex-row items-baseline gap-2">
      <Text testID={`reset-label-${props.cycle}`} className="text-11 text-text-muted">
        {CYCLE_LABEL[props.cycle]}
      </Text>
      <Text
        testID={`reset-value-${props.cycle}`}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={TABULAR_NUMS}
        className="ml-auto shrink text-xs font-bold text-text"
      >
        {formatResetRemaining(props.countdown.remainingMs, props.cycle === 'daily' ? 'second' : 'minute')}
      </Text>
    </View>
  )
}

/** 숫자 타일 셋과 그 위의 이름. `fill` 이면 타일이 묶음의 폭을 나눠 갖고, 아니면 52 다 */
function CountdownTiles(props: {
  cycle: CycleKey
  label: string
  countdown: ResetCountdown
  fill: boolean
}): React.JSX.Element {
  const { fill } = props
  return (
    <View testID={`reset-tiles-${props.cycle}`} className={fill ? 'min-w-0 flex-1 gap-1.5' : 'gap-1.5'}>
      <Text className="text-xs font-bold text-text-muted">{props.label}</Text>
      <View className="flex-row gap-[3px]">
        {countdownTilesOf(props.cycle, props.countdown.remainingMs).map(({ value, unit }) => (
          <View key={unit} className={`items-center gap-[3px] ${fill ? 'min-w-0 flex-1' : 'w-[52px]'}`}>
            <View
              testID="reset-tile-box"
              className={`h-[43px] items-center justify-center self-stretch rounded-xl ${fill ? 'bg-card-inset' : 'bg-surface'}`}
            >
              <Text testID="reset-tile-value" style={TABULAR_NUMS} className="text-2xl font-bold text-text">
                {value}
              </Text>
            </View>
            <Text className="text-11 text-text-muted">{unit}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

export function ResetCountdownWidget({ data }: WidgetProps): React.JSX.Element {
  const { resets } = data
  const { kind } = useDesignLayout()

  if (kind === 'wide') {
    return (
      <View testID="widget-reset-countdown" className="grow flex-row items-center gap-[38px] pr-5">
        <CountdownTiles cycle="daily" label="일일 초기화까지" countdown={resets.daily} fill={false} />
        <CountdownTiles cycle="weekly" label="주간 초기화까지" countdown={resets.weekly} fill={false} />
      </View>
    )
  }

  if (kind === 'mid') {
    return (
      <View testID="widget-reset-countdown" className="gap-2 p-3">
        <Text className="text-11 font-bold text-text-muted">{TITLE}</Text>
        <View className="flex-row gap-4">
          <CountdownTiles cycle="daily" label={CYCLE_LABEL.daily} countdown={resets.daily} fill />
          <CountdownTiles cycle="weekly" label={CYCLE_LABEL.weekly} countdown={resets.weekly} fill />
        </View>
      </View>
    )
  }

  return (
    <View testID="widget-reset-countdown" className="grow justify-center gap-1 px-3 py-2.5">
      <Text className="text-11 font-bold text-text-muted">{TITLE}</Text>
      <View className="gap-0.5 rounded-lg bg-card-inset px-2 py-1">
        <Row cycle="daily" countdown={resets.daily} />
        <Row cycle="weekly" countdown={resets.weekly} />
      </View>
    </View>
  )
}
