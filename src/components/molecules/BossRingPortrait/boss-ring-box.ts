/**
 * 보스 고리 자리의 치수. 고리를 놓을 자리의 크기를 칸 폭 계산이 미리 알아야 해서 부품 밖에서도 읽는다.
 */

/** 초상을 고리 자리 안쪽에 두는 여백. 그 둘레에 테두리와 칠 두 겹을 두른다 */
export const PORTRAIT_INSET = 6
/** 배지가 고리 정사각 아래로 더 나오는 높이 */
const BADGE_DROP = 6
/** 난이도 배지 자리가 고리 좌우로 넘는 폭. 고리 폭에 묶으면 작은 고리의 `익스트림` 이 두 줄이 된다 */
export const BADGE_SPILL = 4

/** 고리 자리의 크기. 초상 둘레에 고리를 두를 정사각에 배지가 걸칠 높이를 더한다 */
export function bossRingBox(portraitSize: number): { width: number; height: number } {
  const width = portraitSize + PORTRAIT_INSET * 2
  return { width, height: width + BADGE_DROP }
}
