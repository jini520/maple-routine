/**
 * 브라우저 판이 그리는 기기. 창 · 안전영역 · 하단 바로 자리를 정하는 부품이 앱의 계산에 이 값을 넣는다. 기기는 Figma 앱 화면의 기기
 * 프레임(390 × 844)이고(태블릿 장면은 `DesignDeviceContext`), 하단 바가 안드로이드 바라서 제스처 내비게이션 안드로이드 기기다. 브라우저에는 상태 바와 내비게이션 바가 없어
 * 인셋(`useSafeAreaInsets`)은 0 이고, 화면이 쓰는 안전영역은 앱처럼 그 인셋에 안드로이드 하한을 단 값이다
 */
import { createContext, useContext } from 'react'

import type { BarBottomEdge } from '../src/lib/bottom-bar-metrics'
import { resolveBottomSafeAreaPx, resolveTopSafeAreaPx } from '../src/lib/resolve-safe-area'
import { resolveScreenLayout, type ScreenLayout } from '../src/lib/resolve-screen-layout'

/** 기기의 플랫폼(`Platform.OS`) */
export const DESIGN_PLATFORM = 'android'

/** 기기의 인셋. 화면 위에 뜨는 층(창 · 팝오버)은 하한 없이 이 값을 쓴다 */
export const DESIGN_INSETS = { top: 0, right: 0, bottom: 0, left: 0 } as const

/** 화면 위아래가 비우는 세로(`useTopSafeAreaPx` · `useBottomSafeAreaPx`) */
export const DESIGN_TOP_SAFE_AREA_PX = resolveTopSafeAreaPx({ insetTopPx: DESIGN_INSETS.top, platform: DESIGN_PLATFORM })
export const DESIGN_BOTTOM_SAFE_AREA_PX = resolveBottomSafeAreaPx({ insetBottomPx: DESIGN_INSETS.bottom, platform: DESIGN_PLATFORM })

/** 하단 바 아래 끝을 정하는 기기 값(`useBarBottomEdge`) */
export const DESIGN_BAR_EDGE: BarBottomEdge = { platform: DESIGN_PLATFORM, bottomSafeAreaPx: DESIGN_BOTTOM_SAFE_AREA_PX, buttonNavigation: false }

/** 화면을 그리는 기기. 폰은 390 × 844, 태블릿은 세로 820 × 1180 · 가로 1180 × 820 이다 */
export type DesignDevice = 'phone' | 'tablet-port' | 'tablet-land'

const layoutOf = (windowWidthPx: number, windowHeightPx: number): ScreenLayout =>
  resolveScreenLayout({ windowWidthPx, windowHeightPx, insetRightPx: DESIGN_INSETS.right, platform: DESIGN_PLATFORM })

/** 기기마다의 화면 구간과 콘텐츠 폭 */
export const DESIGN_LAYOUTS: Readonly<Record<DesignDevice, ScreenLayout>> = {
  phone: layoutOf(390, 844),
  'tablet-port': layoutOf(820, 1180),
  'tablet-land': layoutOf(1180, 820),
}

/** 폰의 화면 구간과 콘텐츠 폭. 부품 카드의 폭도 이 값이다 */
export const DESIGN_SCREEN_LAYOUT = DESIGN_LAYOUTS.phone

/** 장면이 그리는 기기. 화면 캔버스가 태블릿 장면에 준다 */
export const DesignDeviceContext = createContext<DesignDevice>('phone')

/** 앱의 `useScreenLayout` 자리 */
export function useDesignLayout(): ScreenLayout {
  return DESIGN_LAYOUTS[useContext(DesignDeviceContext)]
}
