import { noticeBannerRatio } from '@maple-routine/core/features/notice/notice-display'

/** 나란히 선 두 배너 열의 사이(px) */
export const NOTICE_BANNER_GAP_PX = 16

/**
 * 태블릿에서 나란히 선 이벤트 · 캐시샵 배너 열의 폭(px). 그림의 가로세로 비율대로 나눠 두 그림의 높이가 같다.
 * @param bodyWidthPx 두 열과 그 사이가 채울 본문 폭
 */
export function noticeBannerColumnWidths(bodyWidthPx: number): { event: number; cashshop: number } {
  const usable = bodyWidthPx - NOTICE_BANNER_GAP_PX
  const eventRatio = noticeBannerRatio('event')
  // 정수가 아니면 칸 폭과 넘긴 거리가 어긋나 배너가 반 픽셀씩 밀린다.
  const event = Math.round((usable * eventRatio) / (eventRatio + noticeBannerRatio('cashshop')))
  return { event, cashshop: usable - event }
}
