import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import { Pressable, View, type ViewStyle } from 'react-native'

import { boxShadowOf } from '../../../lib/shadow'
import { FLOATING_PLATE_SHADOW, resolveFloatingPlate } from '../../../lib/theme/floating-plate'
import { tapFeedback } from '../../../native/haptics'
import { useThemeAppearance } from '../../../theme/context'
import { HEADER_BUTTON_SIZE, HEADER_BUTTON_TOUCH } from './header-button-size'
import { headerSymbol } from './header-symbol'
import type { HeaderSymbol } from './header-symbol-name'

export interface HeaderButtonProps {
  /** 원 안의 기호 */
  symbol: HeaderSymbol
  /** 스크린 리더가 읽는 이름 */
  label: string
  onPress: () => void
}

const BOX: ViewStyle = { width: HEADER_BUTTON_SIZE, height: HEADER_BUTTON_SIZE }
const CIRCLE: ViewStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: HEADER_BUTTON_SIZE / 2 }
/** 원이 손가락보다 작아 누르는 자리를 원 밖으로 넓힌 몫 */
const HIT_SLOP = Math.max(0, (HEADER_BUTTON_TOUCH - HEADER_BUTTON_SIZE) / 2)

/**
 * 화면 머리의 원 버튼. iOS 26 내비게이션 바의 시스템 버튼처럼 유리 원이고, 누르면 두드림을 낸다.
 *
 * 원은 하단바와 같은 판이다. iOS 26 이상은 하단바 판과 같은 유리, 그 밖은 하단바와 같은 판 색에 그림자다. 한 화면에
 * 하단바와 함께 뜨므로 값이 갈리면 같은 앱 안에 판이 둘이 된다.
 *
 * 유리는 `Pressable` 안이 아니라 그 뒤의 형제다. 안에 두면 iOS 가 그 `GlassView` 를 그리지 않는다.
 *
 * @example
 * <HeaderButton symbol="settings" label="설정" onPress={() => navigation.navigate('AppSettings')} />
 */
export function HeaderButton({ symbol, label, onPress }: HeaderButtonProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const plate = resolveFloatingPlate(definition)

  return (
    <View testID="header-button" style={BOX}>
      {isLiquidGlassAvailable() ? (
        <GlassView
          testID="header-button-glass"
          glassEffectStyle="regular"
          colorScheme={definition.mode}
          tintColor={plate.glassTint}
          pointerEvents="none"
          style={CIRCLE}
        />
      ) : (
        <View
          testID="header-button-plate"
          pointerEvents="none"
          style={[CIRCLE, { backgroundColor: plate.color, boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW) }]}
        />
      )}
      <Pressable
        role="button"
        aria-label={label}
        hitSlop={HIT_SLOP}
        onPress={() => {
          tapFeedback()
          onPress()
        }}
        style={CIRCLE}
      >
        {headerSymbol(symbol, definition.text)}
      </Pressable>
    </View>
  )
}
