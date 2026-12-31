/**
 * 보스 고리 자리와 고리의 치수. 칸 폭 계산이 고리 자리의 크기를 미리 알아야 하고 디자인 시스템의 브라우저 판도 같은 값을 읽어서, 부품 밖에 둔다.
 */

/** 초상을 고리 자리 안쪽에 두는 여백. 그 둘레에 테두리와 칠 두 겹을 두른다 */
export const PORTRAIT_INSET = 6
/** 배지가 고리 정사각 아래로 더 나오는 높이 */
const BADGE_DROP = 6
/** 난이도 배지 자리가 고리 좌우로 넘는 폭. 고리 폭에 묶으면 작은 고리의 `익스트림` 이 두 줄이 된다 */
export const BADGE_SPILL = 4
/** 초상 가장자리에서 고리 중심선까지 */
export const RING_OFFSET = 3.75
export const RING_BORDER_WIDTH = 3.5
export const RING_FILL_WIDTH = 2
/** 배지가 초상 아래쪽에 걸치는 높이 */
export const BADGE_OVERLAP = 5

/** 고리의 바깥 지름 */
export function bossRingDiameter(portraitSize: number): number {
  return portraitSize + RING_OFFSET * 2 + RING_BORDER_WIDTH
}

/** 고리 자리의 크기. 초상 둘레에 고리를 두를 정사각에 배지가 걸칠 높이를 더한다 */
export function bossRingBox(portraitSize: number): { width: number; height: number } {
  const width = portraitSize + PORTRAIT_INSET * 2
  return { width, height: width + BADGE_DROP }
}
