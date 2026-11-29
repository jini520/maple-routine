/**
 * 캐릭터 칸의 치수. 회차 카드와 today 의 다음 파티 스케줄 위젯이 같은 칸을 쓴다.
 *
 * 머리 폭은 이름 길이가 아니라 이름 칸 폭(같은 글자 크기의 한글 네 글자)이 정한다. 이름 길이에 따라 머리 폭이 바뀌면 고리가
 * 시작하는 자리가 칸마다 갈린다.
 */

/** 칸의 좌우 안쪽 여백 */
export const CELL_PADDING_X = 10
/** 칸의 위아래 안쪽 여백 */
export const CELL_PADDING_Y = 8
/** 머리와 고리 사이 */
export const HEAD_GAP = 10
/** 머리의 얼굴 지름 */
export const FACE_SIZE = 32
/** 월드 엠블럼 자리. 엠블럼이 없어도 비워 둬서 이름이 칸마다 같은 자리에서 시작한다 */
export const EMBLEM_WIDTH = 14
export const EMBLEM_HEIGHT = 15
/** 엠블럼과 이름 사이 */
export const EMBLEM_GAP = 4
/** 보스 고리 하나가 차지하는 자리(배지 포함) */
export const RING_WIDTH = 52
export const RING_HEIGHT = 58
/** 고리 사이 */
export const RING_GAP = 4
/** 한 줄에 둘을 놓을 때 두 칸 사이이자 줄 사이 */
export const PAIR_GAP = 6

/** 머리 폭. 엠블럼 · 간격 · 이름 칸 */
export function characterHeadWidth(nameCellWidth: number): number {
  return EMBLEM_WIDTH + EMBLEM_GAP + nameCellWidth
}

/** 고리를 모두 한 줄에 놓는 칸의 폭. 이보다 좁으면 고리가 다음 줄로 넘어간다 */
export function characterCellMinWidth(bossCount: number, nameCellWidth: number): number {
  const rings = bossCount * RING_WIDTH + Math.max(bossCount - 1, 0) * RING_GAP
  return CELL_PADDING_X + characterHeadWidth(nameCellWidth) + HEAD_GAP + rings + CELL_PADDING_X
}

/**
 * 줄바꿈 상자 안에서 칸 자리가 바라는 폭. 자리는 좌우에 간격의 반씩 안쪽 여백을 두므로 칸 폭에 간격을 더한다.
 *
 * 자리의 폭이 반 칸(`50%`)과 한 줄(`100%`) 사이로 묶여서, 이웃한 두 칸이 모두 반 칸에 들 때만 한 줄에 둘이 선다.
 */
export function characterSlotBasis(bossCount: number, nameCellWidth: number): number {
  return characterCellMinWidth(bossCount, nameCellWidth) + PAIR_GAP
}
