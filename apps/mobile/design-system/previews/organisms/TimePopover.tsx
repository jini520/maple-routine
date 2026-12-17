import { MINUTE_STEP } from '@maple-routine/core/features/party-appointments/draft'

import { cardWidth, type Cards } from '../../card'
import { View } from '../../native'
import { ClockIcon } from '../../parts/atoms/Icon'
import { TimePopover } from '../../parts/organisms/TimePopover'
import { useThemeAppearance } from '../../theme'

/** Figma `TimePopover` 의 고른 시각(21:30) */
const START_MINUTES = 21 * 60 + 30
/** 파티 알람의 미리 알림 길이(1시간 15분 전) */
const LEAD_MINUTES = 75

/** 팝오버가 뜨는 장면 상자. 앵커는 위쪽 가운데다 */
const SCENE = { width: 224, height: 220 }
const ANCHOR_SIZE = 24

function noop(): void {}

function Label(props: { children: string }): React.JSX.Element {
  return <span className="text-xs text-text-muted">{props.children}</span>
}

/** 시계 아이콘 앵커와 그 아래로 열린 시각 팝오버 */
function Scene(props: { minutes: number; units?: { hour: string; minute: string } }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const anchor = { left: (SCENE.width - ANCHOR_SIZE) / 2, top: 12, width: ANCHOR_SIZE, height: ANCHOR_SIZE }
  return (
    <div className="relative overflow-hidden rounded-[12px] bg-bg" style={SCENE}>
      <View className="items-center justify-center" style={{ position: 'absolute', ...anchor }}>
        <ClockIcon size={14} color={definition.textMuted} strokeWidth={2} aria-hidden />
      </View>
      <TimePopover minutes={props.minutes} step={MINUTE_STEP} units={props.units} anchor={anchor} onConfirm={noop} onClose={noop} />
    </div>
  )
}

export const cards: Cards = {
  TimePopover: {
    height: 260,
    width: cardWidth(SCENE.width * 2 + 24),
    render: () => (
      <div className="flex flex-row gap-6">
        <div className="flex flex-col gap-1">
          <Label>TimePopover</Label>
          <Scene minutes={START_MINUTES} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>TimePopover · units</Label>
          <Scene minutes={LEAD_MINUTES} units={{ hour: '시간', minute: '분 전' }} />
        </div>
      </div>
    ),
  },
}
