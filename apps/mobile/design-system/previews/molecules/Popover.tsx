import type { CSSProperties } from 'react'

import { CARET_WIDTH } from '@maple-routine/core/lib/popover-anchor'

import type { Cards } from '../../card'
import { buildPopoverScopeVariables } from '../../../src/theme/theme-vars'
import { View } from '../../native'
import { AlertCircleIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { AnchoredPopover, PopoverCaret, PopoverLayer } from '../../parts/molecules/Popover'
import { useThemeAppearance } from '../../theme'

/** 앵커 팝오버를 띄우는 장면 상자. 폭 224 의 가운데 앵커라 폭 200 상자가 층 왼쪽 끝 12 에 서고, 꼬리는 상자 왼쪽에서 94 다(Figma 와 같다) */
const SCENE = { width: 224, height: 112 }
const ANCHOR_SIZE = 24
const POPOVER_WIDTH = 200
/** 꼬리 넷을 보이는 작은 상자 */
const CARET_BOX = { width: 56, height: 36 }

function noop(): void {}

function Label(props: { children: string }): React.JSX.Element {
  return <span className="text-xs text-text-muted">{props.children}</span>
}

/** 앵커(느낌표)와 그 앵커에 붙어 뜬 팝오버. 앵커가 위에 있으면 아래로, 아래에 있으면 위로 연다 */
function AnchorScene(props: { anchorTop: number; testID: string }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const anchor = { left: (SCENE.width - ANCHOR_SIZE) / 2, top: props.anchorTop, width: ANCHOR_SIZE, height: ANCHOR_SIZE }
  return (
    <div className="relative" style={SCENE}>
      <View className="items-center justify-center" style={{ position: 'absolute', ...anchor }}>
        <AlertCircleIcon size={14} color={definition.textMuted} strokeWidth={2} aria-hidden />
      </View>
      <AnchoredPopover testID={props.testID} ariaLabel="설명" closeLabel="설명 닫기" anchor={anchor} width={POPOVER_WIDTH} onClose={noop} className="p-3">
        <Text className="text-sm text-text">팝오버 내용</Text>
      </AnchoredPopover>
    </div>
  )
}

function Carets(): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const plate: CSSProperties = { ...(buildPopoverScopeVariables(definition) as CSSProperties), ...CARET_BOX }
  const left = (CARET_BOX.width - CARET_WIDTH) / 2
  const top = (CARET_BOX.height - CARET_WIDTH) / 2
  return (
    <div className="flex flex-row gap-6 pt-3">
      <View className="rounded-[12px] bg-surface shadow-lg" style={plate}>
        <PopoverCaret edge="top" left={left} />
      </View>
      <View className="rounded-[12px] bg-surface shadow-lg" style={plate}>
        <PopoverCaret edge="bottom" left={left} />
      </View>
      <View className="rounded-[12px] bg-surface shadow-lg" style={plate}>
        <PopoverCaret edge="left" top={top} />
      </View>
      <View className="rounded-[12px] bg-surface shadow-lg" style={plate}>
        <PopoverCaret edge="right" top={top} />
      </View>
    </div>
  )
}

export const cards: Cards = {
  Popover: {
    height: 320,
    width: 560,
    render: () => (
      <div className="flex flex-col gap-6">
        <div className="flex flex-row gap-6">
          <div className="flex flex-col gap-1">
            <Label>AnchoredPopover · below</Label>
            <AnchorScene anchorTop={12} testID="popover-below" />
          </div>
          <div className="flex flex-col gap-1">
            <Label>AnchoredPopover · above</Label>
            <AnchorScene anchorTop={SCENE.height - 12 - ANCHOR_SIZE} testID="popover-above" />
          </div>
        </div>
        <div className="flex flex-row gap-6">
          <div className="flex flex-col gap-1">
            <Label>PopoverLayer · scrim</Label>
            <div className="relative" style={{ width: 200, height: 120 }}>
              <PopoverLayer closeLabel="설명 닫기" onClose={noop} scrim>
                {null}
              </PopoverLayer>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Label>PopoverCaret · top · bottom · left · right</Label>
            <Carets />
          </div>
        </div>
      </div>
    ),
  },
}
