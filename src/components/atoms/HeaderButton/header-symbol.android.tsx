/**
 * 화면 머리 원 버튼의 안드로이드 기호. lucide(ISC 라이선스)로 iOS 의 SF Symbols 와 크기 · 굵기를 맞춘다.
 *
 * SF 그림은 라이선스가 Apple 플랫폼 밖에서 쓰는 것을 막아 이 파일에서 가져오지 않는다.
 */
import { View } from 'react-native'

import { ChevronLeftIcon, SettingsIcon } from '../Icon/lucide'
import type { HeaderSymbol } from './header-symbol-name'

/**
 * 아이콘 크기 · 24 격자의 선 굵기 · 원 안 자리.
 *
 * 선은 둘 다 실제 2.33 이다(32 에서 1.75, 28 에서 2). SF 기호의 굵기에 맞춘 값이다. 뒤로 화살은 iOS 기호처럼 원 가운데보다
 * 왼쪽으로 1.5 치우친다.
 */
const SYMBOLS = {
  back: { Icon: ChevronLeftIcon, size: 32, strokeWidth: 1.75, left: 4.5, top: 6 },
  settings: { Icon: SettingsIcon, size: 28, strokeWidth: 2, left: 8, top: 8 },
} as const

/**
 * 원 안에 놓을 기호 하나.
 *
 * @param symbol 기호 이름
 * @param color 기호 색. 테마 `text`
 */
export function headerSymbol(symbol: HeaderSymbol, color: string): React.JSX.Element {
  const { Icon, size, strokeWidth, left, top } = SYMBOLS[symbol]

  return (
    <View testID={`header-symbol-${symbol}`} style={{ position: 'absolute', left, top }}>
      <Icon color={color} size={size} strokeWidth={strokeWidth} aria-hidden />
    </View>
  )
}
