/** 타입 검사의 진입점. 앱 번들과 jest 는 플랫폼별 파일(`bar-symbol.ios.tsx` · `bar-symbol.android.tsx`)을 고른다. jest 는 iOS 파일이다. */
export { barSymbol } from './bar-symbol.ios'
