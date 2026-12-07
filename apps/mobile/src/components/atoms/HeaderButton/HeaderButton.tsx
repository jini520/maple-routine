import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import { Pressable, View, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import {
  FLOATING_CIRCLE_PRESS_GROW,
  FLOATING_PLATE_SHADOW,
  FLOATING_PRESS_SPRING,
  FLOATING_RELEASE_SPRING,
  resolveFloatingPlate,
  type FloatingPlate,
} from '../../../lib/theme/floating-plate'
import { tapFeedback } from '@maple-routine/core/native/haptics'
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

/** 원이 손가락보다 작아 누르는 자리를 원 둘레로 넓힌 몫 */
const RING = Math.max(0, (HEADER_BUTTON_TOUCH - HEADER_BUTTON_SIZE) / 2)

/** 유리가 없는 곳에서 누르는 동안 원이 커지는 몫. 하단바 ← 원(54)과 같은 몫이면 36 원에서는 너무 커서 절반이다 */
const PRESS_GROW = FLOATING_CIRCLE_PRESS_GROW / 2

/**
 * 누르는 자리 상자. 원 둘레로 `RING` 씩 크고, 바깥 여백을 그만큼 빼서 배치는 원 크기 그대로다.
 *
 * `hitSlop` 으로 넓히지 않는 것은 RN 이 누름 영역을 부모 상자 밖으로 넓히지 않아서다. 원 크기 상자 안에서는 효과가 없었다.
 */
const TOUCH_BOX: ViewStyle = {
  width: HEADER_BUTTON_SIZE + RING * 2,
  height: HEADER_BUTTON_SIZE + RING * 2,
  margin: -RING,
}
const FILL: ViewStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }
const CIRCLE: ViewStyle = {
  position: 'absolute',
  left: RING,
  top: RING,
  width: HEADER_BUTTON_SIZE,
  height: HEADER_BUTTON_SIZE,
  borderRadius: HEADER_BUTTON_SIZE / 2,
}

/**
 * 화면 머리의 원 버튼. iOS 26 내비게이션 바의 시스템 버튼처럼 유리 원이고, 누르면 두드림을 내고 원이 부푼다.
 *
 * 원은 하단바와 같은 판이다. iOS 26 이상은 하단바 판과 같은 유리, 그 밖은 하단바와 같은 판 색에 그림자다. 한 화면에
 * 하단바와 함께 뜨므로 값이 갈리면 같은 앱 안에 판이 둘이 된다.
 *
 * @example
 * <HeaderButton symbol="settings" label="설정" onPress={() => navigation.navigate('AppSettings')} />
 */
export function HeaderButton({ symbol, label, onPress }: HeaderButtonProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const plate = resolveFloatingPlate(definition)
  const press = (): void => {
    tapFeedback()
    onPress()
  }
  const glyph = headerSymbol(symbol, definition.text)

  return (
    <View testID="header-button" style={TOUCH_BOX}>
      {isLiquidGlassAvailable() ? (
        <>
          {/* 원 둘레의 누르는 자리. 원 안은 유리 안의 버튼이 받고, 스크린 리더에는 그 버튼 하나만 보인다. */}
          <Pressable
            testID="header-button-ring"
            accessible={false}
            importantForAccessibility="no"
            onPress={press}
            style={FILL}
          />
          {/* 유리가 손가락을 받아야 시스템이 유리를 부풀린다. 그래서 버튼을 유리 안에 둔다. 거꾸로 유리를 버튼 안에
              두면 iOS 가 그 유리를 그리지 않는다. */}
          <GlassView
            testID="header-button-glass"
            glassEffectStyle="regular"
            isInteractive
            colorScheme={definition.mode}
            tintColor={plate.glassTint}
            style={CIRCLE}
          >
            <Pressable role="button" aria-label={label} onPress={press} style={FILL}>
              {glyph}
            </Pressable>
          </GlassView>
        </>
      ) : (
        <PlateButton label={label} plate={plate} shadowColor={definition.shadowColor} onPress={press}>
          {glyph}
        </PlateButton>
      )}
    </View>
  )
}

/**
 * 유리가 없는 곳(iOS 26 미만 · 안드로이드)의 원. 누르는 동안 하단바의 ← 원처럼 커지고 누름 색이 찬다.
 *
 * 애니메이션 뷰의 스타일은 고정 값까지 애니메이션 스타일 하나에 둔다. 고정 스타일과 섞으면 고정 쪽이 버려지는 경우가 있다.
 */
function PlateButton(props: {
  label: string
  plate: FloatingPlate
  shadowColor: string
  onPress: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const { plate } = props
  const pressed = useSharedValue(0)
  const circleStyle = useAnimatedStyle(() => ({
    ...CIRCLE,
    transform: [{ scale: 1 + PRESS_GROW * pressed.get() }],
  }))
  const fillStyle = useAnimatedStyle(() => ({
    ...FILL,
    borderRadius: HEADER_BUTTON_SIZE / 2,
    backgroundColor: plate.pressFill,
    opacity: pressed.get(),
  }))

  return (
    <Pressable
      role="button"
      aria-label={props.label}
      onPressIn={() => pressed.set(withSpring(1, FLOATING_PRESS_SPRING))}
      onPressOut={() => pressed.set(withSpring(0, FLOATING_RELEASE_SPRING))}
      onPress={props.onPress}
      style={FILL}
    >
      <Animated.View testID="header-button-circle" pointerEvents="none" style={circleStyle}>
        <View
          testID="header-button-plate"
          style={[
            FILL,
            {
              borderRadius: HEADER_BUTTON_SIZE / 2,
              backgroundColor: plate.color,
              boxShadow: boxShadowOf(props.shadowColor, FLOATING_PLATE_SHADOW),
            },
          ]}
        />
        <Animated.View testID="header-button-press-fill" style={fillStyle} />
        {props.children}
      </Animated.View>
    </Pressable>
  )
}
