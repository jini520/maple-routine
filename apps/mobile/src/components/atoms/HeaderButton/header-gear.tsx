/**
 * 화면 머리 설정 원의 톱니. iOS · 안드로이드가 같은 앱 톱니(`GearIcon`)를 쓴다.
 *
 * today 바로가기의 설정 칸과 같은 그림이라, 한 앱 안에 톱니가 둘이 되지 않는다.
 */
import { View } from 'react-native'

import { GearIcon } from '../Icon/GearIcon'
import { HEADER_BUTTON_SIZE } from './header-button-size'

/** 톱니의 크기. 지름의 28/44 라, 실제 선 굵기가 안드로이드 뒤로 화살(지름의 32/44, 선 1.75)과 같다 */
const GEAR_SIZE = (HEADER_BUTTON_SIZE * 28) / 44

/**
 * 원 가운데에 놓는 톱니.
 *
 * @param color 기호 색. 테마 `text`
 */
export function headerGear(color: string): React.JSX.Element {
  const offset = (HEADER_BUTTON_SIZE - GEAR_SIZE) / 2

  return (
    <View testID="header-symbol-settings" style={{ position: 'absolute', left: offset, top: offset, width: GEAR_SIZE, height: GEAR_SIZE }}>
      <GearIcon color={color} size={GEAR_SIZE} strokeWidth={2} aria-hidden />
    </View>
  )
}
