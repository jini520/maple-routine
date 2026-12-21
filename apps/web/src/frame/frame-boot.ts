/**
 * 웹 틀의 폭 구간. 스크롤 막대를 뺀 창 폭으로 좁음 · 중간 · 넓음을 고르고, CSS 는 `<html data-frame>` 으로 배치를 바꾼다.
 */
import { LEADERBOARD_FRAME_MIN, topAdSlot, type AdSize } from '../features/ads/ad-placement'

export type FrameKind = 'phone' | 'mid' | 'wide'

/**
 * 폭 구간을 켜는 스위치. 꺼져 있는 동안 틀은 본문 폭 1200 보다 좁아지지 않고 구간은 늘 넓음이다. 모든 페이지를 구간에 맞춘 뒤에 켠다.
 * 반쯤 바뀐 사이트를 보이지 않으려는 것이다.
 */
export const FRAME_RESPONSIVE: boolean = false

/** 좁음과 중간의 경계. 앱이 태블릿 배치로 바꾸는 폭과 같다 */
const MID_FRAME_MIN = 600
/** 중간과 넓음의 경계 */
const WIDE_FRAME_MIN = 1024

/**
 * 이 폭의 구간.
 *
 * @param layoutWidth 스크롤 막대를 뺀 창 폭
 * @param responsive 폭 구간이 켜져 있는가(`FRAME_RESPONSIVE`)
 */
export function frameOf(layoutWidth: number, responsive: boolean): FrameKind {
  if (!responsive || layoutWidth >= WIDE_FRAME_MIN) return 'wide'
  return layoutWidth >= MID_FRAME_MIN ? 'mid' : 'phone'
}

/**
 * `data-frame-ad` 에 거는 맨 위 광고 자리 크기(`728x90`).
 *
 * @param layoutWidth 스크롤 막대를 뺀 창 폭
 */
export function frameAdKey(frame: FrameKind, layoutWidth: number): string {
  const size: AdSize = topAdSlot(frame, layoutWidth)
  return `${size.width}x${size.height}`
}

/**
 * `<html data-frame>` 과 맨 위 광고 자리 크기(`data-frame-ad`)를 첫 그림 전에 거는 스크립트. `app/layout.tsx` 가 `<head>` 에 굽는다.
 *
 * 번들이 아니라 문자열인 것은 HTML 을 읽는 도중에 돌아야 해서다. 번들을 기다리면 정적 HTML 이 다른 배치로 한 번 그려진다. 창 크기와
 * 스크롤 막대가 바뀌면 다시 건다. 창이 열려 스크롤을 잠근 동안은 막대가 사라져 폭이 늘어도 건드리지 않고, 창을 닫으면 다시 건다.
 */
export function frameBootScript(responsive: boolean): string {
  const ad = (frame: FrameKind, width: number) => `'${frameAdKey(frame, width)}'`
  return `(function () {
  var root = document.documentElement;
  function apply() {
    if (root.hasAttribute('data-modal-open')) return;
    var width = root.clientWidth;
    var frame = !${responsive} || width >= ${WIDE_FRAME_MIN} ? 'wide' : width >= ${MID_FRAME_MIN} ? 'mid' : 'phone';
    root.dataset.frame = frame;
    root.dataset.frameAd =
      frame === 'wide' ? ${ad('wide', WIDE_FRAME_MIN)} : frame === 'phone' ? ${ad('phone', 0)} : width >= ${LEADERBOARD_FRAME_MIN} ? ${ad('mid', LEADERBOARD_FRAME_MIN)} : ${ad('mid', MID_FRAME_MIN)};
  }
  apply();
  window.addEventListener('resize', apply);
  if (typeof ResizeObserver === 'function') new ResizeObserver(apply).observe(root);
  if (typeof MutationObserver === 'function') new MutationObserver(apply).observe(root, { attributeFilter: ['data-modal-open'] });
})();`
}

export const FRAME_BOOT_SCRIPT = frameBootScript(FRAME_RESPONSIVE)
