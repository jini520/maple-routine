/**
 * 화면 머리의 원 버튼 atom 의 브라우저 판. iOS 26 유리가 없는 곳의 모양이라 하단바와 같은 판 색 원에 그림자를 그린다. 판 색과 그림자는
 * 앱의 계산(`resolveFloatingPlate` · `boxShadowOf`)을 고른 테마로 부른다. 뒤로 기호는 안드로이드의 lucide 화살이다. iOS 의 SF Symbols
 * 그림은 라이선스가 Apple 플랫폼 밖에서 쓰는 것을 막는다
 */
import type { CSSProperties } from 'react'

import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import type { HeaderButtonProps } from '../../../src/components/atoms/HeaderButton/HeaderButton'
import { HEADER_BUTTON_SIZE, HEADER_BUTTON_TOUCH } from '../../../src/components/atoms/HeaderButton/header-button-size'
import type { HeaderSymbol } from '../../../src/components/atoms/HeaderButton/header-symbol-name'
import { FLOATING_PLATE_SHADOW, resolveFloatingPlate } from '../../../src/lib/theme/floating-plate'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { ChevronLeftIcon, GearIcon } from './Icon'

/** 원이 손가락보다 작아 누르는 자리를 원 둘레로 넓힌 몫 */
const RING = Math.max(0, (HEADER_BUTTON_TOUCH - HEADER_BUTTON_SIZE) / 2)
/** 누르는 자리 상자. 바깥 여백을 그만큼 빼서 배치는 원 크기 그대로다 */
const TOUCH_BOX: CSSProperties = { width: HEADER_BUTTON_SIZE + RING * 2, height: HEADER_BUTTON_SIZE + RING * 2, margin: -RING }
const FILL: CSSProperties = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }
const CIRCLE: CSSProperties = {
  position: 'absolute',
  left: RING,
  top: RING,
  width: HEADER_BUTTON_SIZE,
  height: HEADER_BUTTON_SIZE,
  borderRadius: HEADER_BUTTON_SIZE / 2,
}

/** 안드로이드 뒤로 화살. 지름 44 원 기준의 크기와 자리를 원 크기에 맞춰 줄인다 */
const SCALE = HEADER_BUTTON_SIZE / 44
const BACK = { size: 32 * SCALE, strokeWidth: 1.75, left: 4.5 * SCALE, top: 6 * SCALE }
/** 톱니의 크기. 지름의 28/44 다 */
const GEAR_SIZE = (HEADER_BUTTON_SIZE * 28) / 44

function headerSymbol(symbol: HeaderSymbol, color: string): React.JSX.Element {
  if (symbol === 'settings') {
    const offset = (HEADER_BUTTON_SIZE - GEAR_SIZE) / 2
    return (
      <View testID="header-symbol-settings" style={{ position: 'absolute', left: offset, top: offset, width: GEAR_SIZE, height: GEAR_SIZE }}>
        <GearIcon color={color} size={GEAR_SIZE} strokeWidth={2} aria-hidden />
      </View>
    )
  }
  return (
    <View testID="header-symbol-back" style={{ position: 'absolute', left: BACK.left, top: BACK.top }}>
      <ChevronLeftIcon color={color} size={BACK.size} strokeWidth={BACK.strokeWidth} aria-hidden />
    </View>
  )
}

export function HeaderButton({ symbol, label, onPress }: HeaderButtonProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const plate = resolveFloatingPlate(definition)
  return (
    <View testID="header-button" style={TOUCH_BOX}>
      <Pressable role="button" aria-label={label} onPress={onPress} style={FILL}>
        <View testID="header-button-circle" pointerEvents="none" style={CIRCLE}>
          <View
            testID="header-button-plate"
            style={{ ...FILL, borderRadius: HEADER_BUTTON_SIZE / 2, backgroundColor: plate.color, boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW) }}
          />
          {headerSymbol(symbol, definition.text)}
        </View>
      </Pressable>
    </View>
  )
}
