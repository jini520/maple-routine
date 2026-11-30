/**
 * 화면 머리 원 버튼의 안드로이드 기호. 뒤로는 lucide(ISC 라이선스)로 iOS 의 SF Symbols 와 크기 · 굵기를 맞추고, 설정은 앱 톱니.
 *
 * SF 그림은 라이선스가 Apple 플랫폼 밖에서 쓰는 것을 막아 이 파일에서 가져오지 않는다.
 */
import { View } from 'react-native'

import { ChevronLeftIcon } from '../Icon/lucide'
import { HEADER_BUTTON_SIZE } from './header-button-size'
import { headerGear } from './header-gear'
import type { HeaderSymbol } from './header-symbol-name'

/** 지름 44 원 기준의 크기와 자리. 원 크기에 맞춰 같은 비율로 줄인다 */
const SCALE = HEADER_BUTTON_SIZE / 44

/**
 * 뒤로 화살. 선은 24 격자에서 1.75 라 크기와 함께 굵기도 줄어 iOS 기호와 같은 비율을 지킨다. iOS 기호처럼 원 가운데보다
 * 왼쪽으로 치우친다.
 */
const BACK = { size: 32 * SCALE, strokeWidth: 1.75, left: 4.5 * SCALE, top: 6 * SCALE }

/**
 * 원 안에 놓을 기호 하나.
 *
 * @param symbol 기호 이름
 * @param color 기호 색. 테마 `text`
 */
export function headerSymbol(symbol: HeaderSymbol, color: string): React.JSX.Element {
  if (symbol === 'settings') return headerGear(color)

  return (
    <View testID="header-symbol-back" style={{ position: 'absolute', left: BACK.left, top: BACK.top }}>
      <ChevronLeftIcon color={color} size={BACK.size} strokeWidth={BACK.strokeWidth} aria-hidden />
    </View>
  )
}
