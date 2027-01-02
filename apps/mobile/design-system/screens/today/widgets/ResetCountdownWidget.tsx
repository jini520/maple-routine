/**
 * 위젯 6 의 브라우저 판. 일일 · 주간 초기화까지 남은 시간을 그리는 타일.
 *
 * 캔버스는 한 장면이라 시계를 읽지 않고, 뷰모델이 장면의 시각 기준으로 센 `remainingMs` 를 그대로 그린다. 임박을 색으로 말하지
 * 않는다. 이 앱에 경고 축이 없어 `error` 를 빌리면 실패의 뜻이 흐려진다.
 *
 * 월간은 그리지 않는다. 대개 멀어 지금 급한 것이 아니다.
 *
 * 세 창 모두 숫자 타일이다. 폰은 카드의 반씩 `일일 초기화까지` · `주간 초기화까지` 를 제목으로 두고 낮은 타일을 놓는다. 태블릿 세로는 제목
 * `초기화까지` 아래에 `일일` · `주간` 을 나란히 두고, 가로는 대표 캐릭터 줄 오른쪽에 카드 없이 선다. 배경 그림 위에 바로 놓여서 가로의
 * 타일은 카드 색이다.
 */

import type { ResetCountdown } from '@maple-routine/core/features/today/view-model'

import { countdownTilesOf } from '../../../../src/app/today/widgets/countdown-tiles'
import type { WidgetProps } from '../../../../src/app/today/widgets/types'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { useDesignLayout } from '../../../device'
import { View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'

const TITLE = '초기화까지'

type CycleKey = 'daily' | 'weekly'

/** 창마다의 타일 모양. 가로는 배경 그림 위에 바로 놓여 카드 색이고 폭을 나눠 갖지 않는다 */
const TILE_CLASS = {
  phone: {
    group: 'min-w-0 flex-1 gap-2',
    label: 'text-11',
    column: 'min-w-0 flex-1 gap-0.5',
    box: 'h-8 rounded-[10px] bg-card-inset',
    value: 'text-base',
  },
  mid: {
    group: 'min-w-0 flex-1 gap-1.5',
    label: 'text-xs',
    column: 'min-w-0 flex-1 gap-[3px]',
    box: 'h-[43px] rounded-xl bg-card-inset',
    value: 'text-2xl',
  },
  wide: {
    group: 'gap-1.5',
    label: 'text-xs',
    column: 'w-[52px] gap-[3px]',
    box: 'h-[43px] rounded-xl bg-surface',
    value: 'text-2xl',
  },
} as const

/** 숫자 타일 셋과 그 위의 이름 */
function CountdownTiles(props: {
  cycle: CycleKey
  label: string
  countdown: ResetCountdown
  shape: keyof typeof TILE_CLASS
}): React.JSX.Element {
  const tile = TILE_CLASS[props.shape]
  return (
    <View testID={`reset-tiles-${props.cycle}`} className={tile.group}>
      <Text className={`${tile.label} font-bold text-text-muted`}>{props.label}</Text>
      <View className="flex-row gap-[3px]">
        {countdownTilesOf(props.cycle, props.countdown.remainingMs).map(({ value, unit }) => (
          <View key={unit} className={`items-center ${tile.column}`}>
            <View testID="reset-tile-box" className={`items-center justify-center self-stretch ${tile.box}`}>
              <Text testID="reset-tile-value" style={TABULAR_NUMS} className={`${tile.value} font-bold text-text`}>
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
  const shape = kind === 'mid' || kind === 'wide' ? kind : 'phone'
  const tiles = (daily: string, weekly: string): React.JSX.Element => (
    <>
      <CountdownTiles cycle="daily" label={daily} countdown={resets.daily} shape={shape} />
      <CountdownTiles cycle="weekly" label={weekly} countdown={resets.weekly} shape={shape} />
    </>
  )

  if (kind === 'mid') {
    return (
      <View testID="widget-reset-countdown" className="gap-2 p-3">
        <Text className="text-11 font-bold text-text-muted">{TITLE}</Text>
        <View className="flex-row gap-4">{tiles('일일', '주간')}</View>
      </View>
    )
  }

  return (
    <View testID="widget-reset-countdown" className={kind === 'wide' ? 'grow flex-row items-center gap-[38px] pr-5' : 'grow flex-row gap-4 p-3'}>
      {tiles('일일 초기화까지', '주간 초기화까지')}
    </View>
  )
}
