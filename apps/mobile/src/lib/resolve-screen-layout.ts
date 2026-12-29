/**
 * 창 크기와 오른쪽 안전영역으로 정하는 화면 구간과 콘텐츠 폭. 창을 읽는 훅(`useScreenLayout`)과 앱 디자인 시스템의 브라우저 판이 같은 계산을 쓴다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 계산을 베끼지 않고 가져다 쓰기 때문이다.
 */

/** 오른쪽 레일 화면의 위아래 여백. 위쪽 안전영역이 0 이라 없으면 헤더가 화면 위 끝에 붙는다. */
export const SIDE_RAIL_EDGE_GAP_PX = 24

/** 이 폭부터 태블릿 배치다. 웹의 중간 폭과 같은 값 */
export const TABLET_MIN_WIDTH_PX = 600

/** 이 폭부터 넓은 폭 배치다. 웹의 넓은 폭과 같은 값 */
export const WIDE_MIN_WIDTH_PX = 1024

/** 태블릿 본문의 폭 상한. 유틸리티 카드 세 장이 한 줄에 드는 가장 좁은 폭 */
export const BODY_MAX_WIDTH_PX = 1040

/**
 * 폰에서 폭을 다 쓰던 카드를 태블릿에서 나란히 놓는 가장 좁은 칸. 이보다 좁으면 그래프의 글자가 겹치고 금액이 카드 밖으로 넘쳐서
 * 폰처럼 한 줄에 하나씩 놓는다. 웹 통계의 중간 폭과 같은 값
 */
export const CARD_COLUMN_MIN_WIDTH_PX = 315

/** 태블릿 본문과 콘텐츠 끝 사이의 최소 폭 */
const TABLET_BODY_GAP_PX = 24

/** 모든 화면이 스스로 주는 좌우 여백(`px-4`) */
const SCREEN_PADDING_PX = 16

/**
 * `side-rail` 은 오른쪽에 레일이 있는 iOS 화면(아이폰 듀오의 외부 · 안쪽 화면)이다. 나머지는 콘텐츠 폭으로 가른다.
 * `mid` · `wide` 는 태블릿과 접는 폰의 안쪽 화면이고, 그보다 좁으면 `phone` 이다.
 */
export type ScreenLayoutKind = 'phone' | 'side-rail' | 'mid' | 'wide'

export interface ScreenLayout {
  kind: ScreenLayoutKind
  /** 창 폭. 창 전체를 덮는 그림과 하단바만 쓴다. */
  windowWidthPx: number
  windowHeightPx: number
  /** 콘텐츠가 놓이는 폭. 창 왼쪽 끝에서 시작한다. */
  contentWidthPx: number
  /** 본문(카드 · 줄)이 서는 폭. */
  bodyWidthPx: number
  /** 화면이 주는 좌우 16 밖에 더 비우는 폭. `mid` · `wide` 가 아니면 0. 스크롤 셸과 바닥 버튼 바가 준다. */
  bodyInsetPx: number
  /** 콘텐츠 오른쪽에 비우는 폭. `side-rail` 이 아니면 0. */
  railWidthPx: number
  /** 콘텐츠 위아래에 더 띄우는 몫. `side-rail` 이 아니면 0. */
  edgeGapPx: number
}

/** 태블릿 배치(중간 · 넓은 폭)인가 */
export function isTabletLayout(layout: Pick<ScreenLayout, 'kind'>): boolean {
  return layout.kind === 'mid' || layout.kind === 'wide'
}

/**
 * 본문 밖 화면 끝까지 바탕을 까는 띠의 여백. 글자는 본문의 좌우 선에 그대로 선다.
 *
 * 왼쪽과 오른쪽을 따로 주는 것은 `px-4` 가 두 쪽을 따로 정해서, `paddingHorizontal` 로는 그 값을 덮지 못하기 때문이다.
 *
 * @returns 태블릿이 아니면 없다. 띠가 놓인 폭이 이미 화면 끝까지다
 */
export function fullWidthStripStyle(
  layout: Pick<ScreenLayout, 'bodyInsetPx'>,
): { marginHorizontal: number; paddingLeft: number; paddingRight: number } | undefined {
  if (layout.bodyInsetPx === 0) return undefined
  const paddingPx = SCREEN_PADDING_PX + layout.bodyInsetPx
  return { marginHorizontal: -layout.bodyInsetPx, paddingLeft: paddingPx, paddingRight: paddingPx }
}

function kindOf(sideRail: boolean, contentWidthPx: number): ScreenLayoutKind {
  if (sideRail) return 'side-rail'
  if (contentWidthPx >= WIDE_MIN_WIDTH_PX) return 'wide'
  return contentWidthPx >= TABLET_MIN_WIDTH_PX ? 'mid' : 'phone'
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
  // 레일은 화면 크기로 가르지 않는다. 듀오 안쪽 화면은 짧은 변이 600 을 넘어도 외부 화면과 같은 레일이 있다.
  // 안드로이드의 옆 안전영역은 화면 구멍 자리라 세로 막대가 들어가지 않는다. 그래서 iOS 에서만 가른다.
  const sideRail = options.platform === 'ios' && insetRightPx > 0
  const contentWidthPx = sideRail ? windowWidthPx - insetRightPx : windowWidthPx
  const kind = kindOf(sideRail, contentWidthPx)
  const bodyWidthPx = isTabletLayout({ kind })
    ? Math.min(contentWidthPx - TABLET_BODY_GAP_PX * 2, BODY_MAX_WIDTH_PX)
    : contentWidthPx - SCREEN_PADDING_PX * 2

  return {
    kind,
    windowWidthPx,
    windowHeightPx,
    contentWidthPx,
    bodyWidthPx,
    bodyInsetPx: (contentWidthPx - bodyWidthPx) / 2 - SCREEN_PADDING_PX,
    railWidthPx: sideRail ? insetRightPx : 0,
    edgeGapPx: sideRail ? SIDE_RAIL_EDGE_GAP_PX : 0,
  }
}
