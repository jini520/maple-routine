/**
 * 화면 머리 원 버튼의 iOS 기호. 뒤로는 SF Symbols @3x PNG 에 테마 글자색을 입힌 그림, 설정은 앱 톱니.
 *
 * SF Symbols 는 라이선스가 Apple 플랫폼 밖에서 쓰는 것을 막는다. 그래서 그림은 이 iOS 전용 파일만 가져오고, 안드로이드는
 * `header-symbol.android.tsx` 를 쓴다.
 */
import { Image } from 'react-native'

import chevronBackward from '../../../assets/header-sf/chevron_backward.png'

import { HEADER_BUTTON_SIZE } from './header-button-size'
import { headerGear } from './header-gear'
import type { HeaderSymbol } from './header-symbol-name'

/**
 * `chevron.backward`(17pt · semibold · large) 그림의 크기와 자리. 지름 44 원 기준의 @3x 픽셀이다.
 *
 * 원 크기에 맞춰 같은 비율로 줄인다. 자리는 시스템 버튼의 기호 자리라 원 한가운데보다 왼쪽으로 치우친다.
 */
const BACK = { w: 33, h: 57, x: 45, y: 38 }

/** @3x 픽셀을 지금 원의 포인트로 바꾸는 비율 */
const SCALE = HEADER_BUTTON_SIZE / (44 * 3)

/**
 * 원 안에 놓을 기호 하나.
 *
 * @param symbol 기호 이름
 * @param color 기호 색. 테마 `text`
 */
export function headerSymbol(symbol: HeaderSymbol, color: string): React.JSX.Element {
  if (symbol === 'settings') return headerGear(color)

  return (
    <Image
      testID="header-symbol-back"
      source={chevronBackward}
      style={{
        position: 'absolute',
        left: BACK.x * SCALE,
        top: BACK.y * SCALE,
        width: BACK.w * SCALE,
        height: BACK.h * SCALE,
        tintColor: color,
      }}
    />
  )
}
