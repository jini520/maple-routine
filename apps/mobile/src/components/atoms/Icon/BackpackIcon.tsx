/**
 * 인벤토리를 가리키는 배낭. 사용자가 고른 그림(둥근 돔 · 굵은 손잡이 고리 · 아래 양옆 옆주머니 · 앞주머니 `⊓`)을 픽셀로 재서
 * 24 격자에 옮긴 채운 아이콘이다. lucide `backpack` 으로 대체하지 않는다.
 *
 * **꺼진 탭도 고른 탭도 채운다**(사용자 지정). 그래서 하단바가 넘기는 `fill` · `strokeWidth` 를 보지 않는다.
 *
 * 앞주머니는 `clipPath` · `mask` 가 아니라 몸통 면의 구멍(`evenodd`)으로 판다. 한 화면에 여러 번 그리면 마스크 id 가 겹친다.
 * 좌표는 웹과 함께 쓰려고 `packages/tokens` 에 있다.
 */
import { BACKPACK_BODY_PATH, BACKPACK_HANDLE_PATH } from '@maple-routine/tokens/icon-paths'
import { Path } from 'react-native-svg'

import { SvgFrame, type IconProps } from './icon-base'

/**
 * @example
 * // 하단바. 클래스를 못 쓰는 자리라 색과 크기를 값으로 준다
 * <BackpackIcon color={color} size={25} />
 */
export function BackpackIcon(props: IconProps): React.JSX.Element {
  return (
    <SvgFrame testID="backpack-icon" {...props}>
      <Path d={BACKPACK_BODY_PATH} fill="currentColor" fillRule="evenodd" />
      <Path d={BACKPACK_HANDLE_PATH} fill="currentColor" />
    </SvgFrame>
  )
}
