/**
 * 앱 `lib/nativewind-interop` 의 브라우저 판. 브라우저는 `className` 을 CSS 로 바로 풀어서 등록할 것이 없다. 아이콘이 가져오는 둘만 두고,
 * 다른 것을 가져오는 부품을 묶으면 esbuild 가 없는 이름이라고 멈춘다
 */
export { Svg } from './react-native-svg'

/** 앱에서는 lucide 아이콘이 `className` 을 받도록 등록한다. 브라우저에서는 그대로 돌려준다 */
export function withIconInterop<T>(Icon: T): T {
  return Icon
}
