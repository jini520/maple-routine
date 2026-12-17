/**
 * 화면이 쓰는 안전영역의 계산. 안전영역 훅(`useTopSafeAreaPx` · `useBottomSafeAreaPx`)과 앱 디자인 시스템의 브라우저 판이 같은
 * 계산을 쓴다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 계산을 베끼지 않고 가져다 쓰기 때문이다. 플랫폼을 인자로 받는 것은 값의 갈림을
 * 렌더 없이 보기 위해서다. 위쪽 하한은 안드로이드에서만 값을 바꾸고 아래쪽은 iOS 인셋이 곧 하한이라, 렌더 트리에서는 한 픽셀도 안 보인다.
 */

/**
 * 안드로이드 상단 하한.
 *
 * 실기기 31.3 → 48. 인셋이 이미 48 이상인 기기(큰 컷아웃)에는 아무것도 안 더한다. 더하는
 * 상수였다면 그런 기기에서 제목이 화면 한참 아래에서 시작한다.
 *
 * 기기 하나를 보고 고른 값이다. 인셋이 40~48 인 기기에서는 더하는 양이 0 에 가까워지고, 그
 * 구간에서 다시 부족 보고가 오면 값이 아니라 정책을 다시 본다.
 */
export const ANDROID_TOP_SAFE_AREA_MIN_PX = 48

/**
 * 안드로이드 하단 하한.
 *
 * iOS 인셋과 같은 수라는 것이 이 값의 전부다. 위의 48 은 iOS(59) 아래에서 고른 값이지만
 * 여기는 고를 것이 없다. 홈 인디케이터가 34 라, 하한을 34 로 두면 안드로이드가 iOS 를
 * 따라잡고 iOS 는 정확히 하한에 앉아 한 픽셀도 안 바뀐다. 48 이었다면 그것은 두 플랫폼을
 * 맞추는 값이 아니라 안드로이드만 더 띄우는 값이다.
 *
 * `Math.max` 라 3버튼 내비(인셋 48)에는 아무것도 안 더한다.
 */
export const ANDROID_BOTTOM_SAFE_AREA_MIN_PX = 34

/** 화면 상단이 비워야 하는 세로. 인셋과 하한 중 **큰 쪽**(안드로이드만)에 위아래 여백을 더한 값. */
export function resolveTopSafeAreaPx(options: {
  /** `useSafeAreaInsets().top`. */
  insetTopPx: number
  /** `Platform.OS`. */
  platform: string
  /** `ScreenLayout.edgeGapPx`. 오른쪽 레일 화면만 0 이 아니다. */
  edgeGapPx?: number
}): number {
  const base =
    options.platform === 'android' ? Math.max(options.insetTopPx, ANDROID_TOP_SAFE_AREA_MIN_PX) : options.insetTopPx
  return base + (options.edgeGapPx ?? 0)
}

/** 화면 하단이 비워야 하는 세로. 인셋과 하한 중 **큰 쪽**이다(안드로이드만). */
export function resolveBottomSafeAreaPx(options: {
  /** `useSafeAreaInsets().bottom`. */
  insetBottomPx: number
  /** `Platform.OS`. */
  platform: string
}): number {
  return options.platform === 'android'
    ? Math.max(options.insetBottomPx, ANDROID_BOTTOM_SAFE_AREA_MIN_PX)
    : options.insetBottomPx
}
