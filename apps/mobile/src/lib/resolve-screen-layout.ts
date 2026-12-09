/**
 * 창 크기와 오른쪽 안전영역으로 정하는 화면 구간과 콘텐츠 폭. 창을 읽는 훅(`useScreenLayout`)과 앱 디자인 시스템의 브라우저 판이 같은 계산을 쓴다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 계산을 베끼지 않고 가져다 쓰기 때문이다.
 */

/** 오른쪽 레일 화면의 위아래 여백. 위쪽 안전영역이 0 이라 없으면 헤더가 화면 위 끝에 붙는다. */
export const SIDE_RAIL_EDGE_GAP_PX = 24

/**
 * `side-rail` 은 오른쪽에 레일이 있는 iOS 화면(아이폰 듀오의 외부 · 안쪽 화면), `phone` 은 그 밖 전부다.
 * 태블릿은 전용 배치를 두지 않아 `phone` 과 같은 배치를 쓴다.
 */
export type ScreenLayoutKind = 'phone' | 'side-rail'

export interface ScreenLayout {
  kind: ScreenLayoutKind
  /** 창 폭. 창 전체를 덮는 그림과 하단바만 쓴다. */
  windowWidthPx: number
  windowHeightPx: number
  /** 콘텐츠가 놓이는 폭. 창 왼쪽 끝에서 시작한다. */
  contentWidthPx: number
  /** 콘텐츠 오른쪽에 비우는 폭. `side-rail` 이 아니면 0. */
  railWidthPx: number
  /** 콘텐츠 위아래에 더 띄우는 몫. `side-rail` 이 아니면 0. */
  edgeGapPx: number
}

export function resolveScreenLayout(options: {
  windowWidthPx: number
  windowHeightPx: number
  /** `useSafeAreaInsets().right`. */
  insetRightPx: number
  /** `Platform.OS`. */
  platform: string
}): ScreenLayout {
  const { windowWidthPx, windowHeightPx, insetRightPx } = options
  // 화면 크기로 가르지 않는다. 듀오 안쪽 화면은 짧은 변이 600 을 넘어도 외부 화면과 같은 레일이 있다.
  // 안드로이드의 옆 안전영역은 화면 구멍 자리라 세로 막대가 들어가지 않는다. 그래서 iOS 에서만 가른다.
  const sideRail = options.platform === 'ios' && insetRightPx > 0

  return {
    kind: sideRail ? 'side-rail' : 'phone',
    windowWidthPx,
    windowHeightPx,
    contentWidthPx: sideRail ? windowWidthPx - insetRightPx : windowWidthPx,
    railWidthPx: sideRail ? insetRightPx : 0,
    edgeGapPx: sideRail ? SIDE_RAIL_EDGE_GAP_PX : 0,
  }
}
