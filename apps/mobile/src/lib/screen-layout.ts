/**
 * 화면 크기 구간과 콘텐츠 폭. 창 크기를 직접 읽는 유일한 판정.
 *
 * 화면마다 따로 판정하면 기준이 갈린다. 그래서 콘텐츠 폭 · 하단바 모양 · 위아래 여백이 모두 이 값을 따른다.
 * 창 크기가 필요한 곳은 `useWindowDimensions` 대신 `useScreenLayout()` 을 쓴다(`window-width-policy.test.ts`).
 */
import { useContext } from 'react'
import { Platform, useWindowDimensions } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'

import { resolveScreenLayout, type ScreenLayout } from './resolve-screen-layout'

export {
  SIDE_RAIL_EDGE_GAP_PX,
  fullWidthStripStyle,
  isTabletLayout,
  resolveScreenLayout,
  type ScreenLayout,
  type ScreenLayoutKind,
} from './resolve-screen-layout'

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

/**
 * 지금 창의 구간과 콘텐츠 폭을 내는 훅.
 *
 * 인셋은 `useSafeAreaInsets` 대신 컨텍스트로 읽는다. 글자 atom 이 이 훅을 거치는데, 프로바이더 밖(atom 테스트)에서
 * `useSafeAreaInsets` 는 던지기 때문이다. 프로바이더가 없으면 인셋 0 으로 본다.
 */
export function useScreenLayout(): ScreenLayout {
  const { width, height } = useWindowDimensions()
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS
  return resolveScreenLayout({ windowWidthPx: width, windowHeightPx: height, insetRightPx: insets.right, platform: Platform.OS })
}
