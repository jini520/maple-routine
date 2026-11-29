/**
 * 보드 보기의 치수.
 *
 * 열 폭 292 는 작은 캐릭터 칸(`compact`)에 보스 고리 넷이 한 줄에 들고, 보스가 하나인 캐릭터 둘이 한 줄에 서는 폭이다. 열
 * 안 카드의 안 폭은 여기서 24(열 여백 6 · 카드 좌우 여백 6 씩)를 뺀 268 이다.
 */

const LANE_WIDTH = 292
export const LANE_GAP = 8
export const SIDE_PADDING = 16
/** 오늘 열로 열 때 앞 열이 비치는 폭 */
export const LEFT_PEEK = 20

/**
 * 화면 폭에 맞춘 열 폭. 좁은 화면에서 오늘 열의 오른쪽이 잘리지 않게 줄인 값.
 *
 * @param contentWidthPx 콘텐츠가 놓이는 폭. 0 이면 아직 모르는 것이라 줄이지 않는다
 */
export function boardLaneWidthOf(contentWidthPx: number): number {
  if (contentWidthPx <= 0) return LANE_WIDTH
  return Math.min(LANE_WIDTH, contentWidthPx - SIDE_PADDING - LEFT_PEEK)
}
