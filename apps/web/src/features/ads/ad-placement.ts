/**
 * 광고를 어느 페이지에 어떤 크기로 띄우는지. 여백 광고 수치는 1200 폭 본문(`PageFrame`) 기준이다.
 */
import type { FrameKind } from '../../frame/frame-boot'
import { POST_LIST_PATHS, POST_ROUTES } from '../../navigation/post-paths'
import { matchesRoute } from '../../navigation/route-pattern'

/**
 * 광고를 띄우는 페이지. 웹의 페이지마다 여기나 `AD_FREE_PATHS` 의 한쪽에 적는다. 적지 않은 주소에는 광고가 없어서, 없는 주소를 받는
 * 404 페이지(AdSense 가 오류 페이지의 광고를 금지한다)에도 광고가 나오지 않는다. `scripts/check-export.mjs` 의 `AD_PAGES` 와 같아야 한다.
 *
 * 공지 · 개발 노트 · 자주 묻는 질문의 글 주소는 라우트 모양(`[id]`)으로 적는다. 글마다 주소가 하나씩이다.
 */
export const AD_PATHS: readonly string[] = [
  '/',
  '/today',
  '/boss',
  '/content',
  '/appointments',
  '/profit',
  '/cashbook',
  '/cashbook/trades',
  '/stats',
  '/inventory',
  '/settings',
  '/utility',
  '/utility/boss-profit-calculator',
  '/utility/item-split',
  '/utility/maspi',
  ...POST_LIST_PATHS,
  ...POST_ROUTES,
]

/**
 * 광고를 띄우지 않는 페이지. 넥슨 로그인에서 돌아오는 페이지는 주소에 로그인을 마무리하는 값이 실려 와 광고 스크립트가 읽을 수 있고,
 * 설정 · 보스 관리는 AdSense 정책이 광고를 막는 조작 화면이다.
 */
export const AD_FREE_PATHS: readonly string[] = ['/auth/nexon', '/settings/app', '/boss/manage']

/** 여백 광고를 띄우지 않는 페이지. 파티 스케줄 보드의 넘기기 화살표가 본문 밖 16~56 에 서서 여백 광고와 겹친다 */
const MARGIN_AD_FREE_PATHS: readonly string[] = ['/appointments']

export interface AdSize {
  readonly width: number
  readonly height: number
}

/** 넓은 틀의 공지 줄 아래 광고 크기 */
const TOP_AD_SIZE: AdSize = { width: 970, height: 90 }

/** 폭이 1024 보다 좁은 틀의 광고 크기. 모두 AdSense 의 표준 크기다 */
const LARGE_MOBILE_BANNER: AdSize = { width: 320, height: 100 }
const MEDIUM_RECTANGLE: AdSize = { width: 300, height: 250 }
const LEADERBOARD: AdSize = { width: 728, height: 90 }
const BANNER: AdSize = { width: 468, height: 60 }

/** 중간 틀에서 728 광고가 들어가는 가장 좁은 폭. 본문 728 과 양옆 여백 24 다 */
export const LEADERBOARD_FRAME_MIN = LEADERBOARD.width + 2 * 24

/** 여백 광고의 폭. AdSense 가 따라 내려오는 광고에 허락하는 세로 광고이고, 큰 것부터 들어가는지 본다 */
export const MARGIN_AD_WIDTHS = [300, 160, 120] as const
export type MarginAdWidth = (typeof MARGIN_AD_WIDTHS)[number]
export const MARGIN_AD_HEIGHT = 600

const CONTENT_WIDTH = 1200
/** 본문과 여백 광고 사이 */
const MARGIN_AD_GAP = 24

/** 이 페이지에 광고를 띄우는가 */
export function showsAds(pathname: string): boolean {
  return AD_PATHS.some((route) => matchesRoute(route, pathname))
}

/** 이 페이지에 여백 광고를 띄우는가. 광고를 띄우는 페이지인지는 따로 본다 */
export function showsMarginAds(pathname: string): boolean {
  return !MARGIN_AD_FREE_PATHS.includes(pathname)
}

/**
 * 이 폭에 들어가는 가장 큰 여백 광고의 폭. 들어가는 것이 없으면 `null`.
 *
 * @param layoutWidth 스크롤 막대를 뺀 창 폭
 */
export function marginAdWidth(layoutWidth: number): MarginAdWidth | null {
  return MARGIN_AD_WIDTHS.find((width) => CONTENT_WIDTH + 2 * (MARGIN_AD_GAP + width) <= layoutWidth) ?? null
}

/**
 * 창 폭이 바뀐 뒤의 여백 광고 폭. 크기는 처음 창 폭을 알 때 한 번 정하고, 그 뒤에는 들어가지 않게 된 광고를 지우기만 한다. 창 크기를
 * 바꿀 때마다 광고를 새로 받으면 사용자가 요청하지 않은 새로 고침이 되기 때문이다.
 *
 * @param previous 지금 폭. `undefined` 는 아직 정하지 않은 것이고 `null` 은 광고가 없는 것이다
 * @param layoutWidth 스크롤 막대를 뺀 창 폭. 0 은 아직 모르는 것이다
 */
export function railWidthAfter(previous: MarginAdWidth | null | undefined, layoutWidth: number): MarginAdWidth | null | undefined {
  if (layoutWidth === 0) return previous
  if (previous === undefined) return marginAdWidth(layoutWidth)
  if (previous === null) return null
  return CONTENT_WIDTH + 2 * (MARGIN_AD_GAP + previous) <= layoutWidth ? previous : null
}

/**
 * 맨 위 광고 자리의 크기. 넓음은 공지 줄 아래, 중간은 공지 줄 아래, 좁음은 머리 아래 자리다.
 *
 * @param layoutWidth 스크롤 막대를 뺀 창 폭
 */
export function topAdSlot(frame: FrameKind, layoutWidth: number): AdSize {
  if (frame === 'wide') return TOP_AD_SIZE
  if (frame === 'phone') return LARGE_MOBILE_BANNER
  return layoutWidth >= LEADERBOARD_FRAME_MIN ? LEADERBOARD : BANNER
}

/**
 * 본문과 footer 사이 광고 자리의 크기. 넓음에는 자리가 없다.
 *
 * @param layoutWidth 스크롤 막대를 뺀 창 폭
 */
export function endAdSlot(frame: FrameKind, layoutWidth: number): AdSize | null {
  if (frame === 'wide') return null
  return frame === 'phone' ? MEDIUM_RECTANGLE : topAdSlot(frame, layoutWidth)
}

/**
 * 창 폭이 바뀐 뒤의 맨 위 · 본문 끝 광고 크기. 여백 광고(`railWidthAfter`)와 같이 처음 자리 크기를 알 때 한 번 정하고, 그 뒤에는 자리보다
 * 커진 광고를 지우기만 한다.
 *
 * @param previous 지금 크기. `undefined` 는 아직 정하지 않은 것이고 `null` 은 광고가 없는 것이다
 * @param slot 지금 자리 크기. `undefined` 는 아직 모르는 것이고 `null` 은 자리가 없는 것이다
 */
export function adSizeAfter(previous: AdSize | null | undefined, slot: AdSize | null | undefined): AdSize | null | undefined {
  if (slot === undefined) return previous
  if (previous === undefined) return slot
  if (previous === null || slot === null) return null
  return previous.width <= slot.width && previous.height <= slot.height ? previous : null
}
