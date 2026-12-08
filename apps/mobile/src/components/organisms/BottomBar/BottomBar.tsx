/** 타입 검사의 진입점. 앱 번들과 jest 는 플랫폼별 파일(`BottomBar.ios.tsx` · `BottomBar.android.tsx`)을 고른다. jest 는 iOS 파일이다. */
export { BottomBar } from './BottomBar.ios'
export type { BarNavigation, BottomBarProps } from './bar-types'
