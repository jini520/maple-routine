/**
 * 화면 머리 원 버튼의 iOS 기호. 맥에서 래스터로 뽑은 SF Symbols @3x PNG 에 색을 입힌다.
 *
 * SF Symbols 는 라이선스가 Apple 플랫폼 밖에서 쓰는 것을 막는다. 그래서 그림은 이 iOS 전용 파일만 가져오고, 안드로이드는
 * `header-symbol.android.tsx` 를 쓴다.
 */
import { Image, type ImageSourcePropType } from 'react-native'

import chevronBackward from '../../../assets/header-sf/chevron_backward.png'
import gear from '../../../assets/header-sf/gear.png'

import type { HeaderSymbol } from './header-symbol-name'

/**
 * 그림과 원 안 자리. 값은 모두 @3x 픽셀이라 포인트는 3 으로 나눈다.
 *
 * 뒤로는 `chevron.backward`(17pt · semibold · large), 톱니는 바 버튼과 같은 `gear`(17pt · medium · large)다. 자리는
 * 시뮬레이터의 시스템 버튼에서 잰 기호 자리다. 원 한가운데가 아니다. 뒤로 기호는 왼쪽으로 1.5 치우쳐 있다.
 */
const SYMBOLS: Readonly<Record<HeaderSymbol, { src: ImageSourcePropType; w: number; h: number; x: number; y: number }>> = {
  back: { src: chevronBackward, w: 33, h: 57, x: 45, y: 38 },
  settings: { src: gear, w: 71, h: 70, x: 30, y: 32 },
}

/**
 * 원 안에 놓을 기호 하나.
 *
 * @param symbol 기호 이름
 * @param color 기호 색. 테마 `text`
 */
export function headerSymbol(symbol: HeaderSymbol, color: string): React.JSX.Element {
  const { src, w, h, x, y } = SYMBOLS[symbol]

  return (
    <Image
      testID={`header-symbol-${symbol}`}
      source={src}
      style={{ position: 'absolute', left: x / 3, top: y / 3, width: w / 3, height: h / 3, tintColor: color }}
    />
  )
}
