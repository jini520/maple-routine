/**
 * 위젯 6. 일일 · 주간 초기화까지 남은 시간을 세는 타일.
 *
 * 지키는 것 셋.
 *
 * ① **시계를 읽는 위젯은 이것뿐이다.** 1초마다 갈리는 값이 위젯 중 여기 하나라, 뷰모델 전체를
 *    1초마다 다시 만들지 않으려고 이 위젯에서만 규칙을 뒤집는다.
 * ② 기준은 **`atMs`**(다음 초기화의 절대 시각)이지 틱 수가 아니다. 틱을 세면 백그라운드에서 타이머가
 *    눌릴 때 조용히 뒤처지고, 그 오차는 화면을 다시 볼 때까지 안 드러난다.
 * ③ 임박을 색으로 말하지 않는다. 이 앱에 경고 축이 없어 `error` 를 빌리면 실패의 뜻이 흐려진다.
 *
 * 월간은 그리지 않는다. 대개 멀어 지금 급한 것이 아니다.
 *
 * 세 창 모두 숫자 타일이다. 폰은 카드의 반씩 `일일 초기화까지` · `주간 초기화까지` 를 제목으로 두고 낮은 타일을 놓는다. 태블릿 세로는 제목
 * `초기화까지` 아래에 `일일` · `주간` 을 나란히 두고, 가로는 대표 캐릭터 줄 오른쪽에 카드 없이 선다. 배경 그림 위에 바로 놓여서 가로의
 * 타일은 카드 색이다.
 * 목적지가 없어 `WidgetGrid` 가 `Pressable` 로 안 감싼다.
 */

import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { Text } from '../../../components/atoms'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { useDemoNowMs } from '../../../lib/demo-stage'
import { useScreenLayout } from '../../../lib/screen-layout'
import type { ResetCountdown } from '@maple-routine/core/features/today/view-model'
import { countdownTilesOf } from './countdown-tiles'
import type { WidgetProps } from './types'

const TITLE = '초기화까지'

const SECOND_MS = 1000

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

/**
 * 1초마다 지금.
 *
 * 뷰모델의 `remainingMs` 는 화면이 만들어진 시점의 값이라 그대로 두면 멈춘 시계다. 여기서
 * 지금을 새로 읽고 `atMs` 에서 빼는 것이 살아 있는 값이다.
 *
 * 간격을 1초로 두면 표시 초가 최대 1초 늦게 넘어갈 수 있다. 카운트다운이 매끄럽게 흐르는
 * 것이 목적이지 초의 경계가 정확한 것이 목적은 아니다.
 */
function useNowMs(): number {
  const demoNowMs = useDemoNowMs()
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), SECOND_MS)
    return () => clearInterval(id)
  }, [])

  return demoNowMs ?? nowMs
}

/** 남은 시간. 뷰모델이 준 절대 시각과 지금 의 차. */
function remainingOf(countdown: ResetCountdown, nowMs: number): number {
  return Math.max(0, countdown.atMs - nowMs)
}

/** 숫자 타일 셋과 그 위의 이름 */
function CountdownTiles(props: {
  cycle: CycleKey
  label: string
  countdown: ResetCountdown
  nowMs: number
  shape: keyof typeof TILE_CLASS
}): React.JSX.Element {
  const tile = TILE_CLASS[props.shape]
  return (
    <View testID={`reset-tiles-${props.cycle}`} className={tile.group}>
      <Text className={`${tile.label} font-bold text-text-muted`}>{props.label}</Text>
      <View className="flex-row gap-[3px]">
        {countdownTilesOf(props.cycle, remainingOf(props.countdown, props.nowMs)).map(({ value, unit }) => (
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
  const nowMs = useNowMs()
  const kind = useScreenLayout((layout) => layout.kind)
  const shape = kind === 'mid' || kind === 'wide' ? kind : 'phone'
  const tiles = (daily: string, weekly: string): React.JSX.Element => (
    <>
      <CountdownTiles cycle="daily" label={daily} countdown={resets.daily} nowMs={nowMs} shape={shape} />
      <CountdownTiles cycle="weekly" label={weekly} countdown={resets.weekly} nowMs={nowMs} shape={shape} />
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
