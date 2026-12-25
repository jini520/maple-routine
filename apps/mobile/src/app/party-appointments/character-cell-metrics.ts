/**
 * 캐릭터 칸의 치수. 회차 카드와 today 의 다음 파티 스케줄 위젯이 같은 칸을 쓰고, 좁은 보드 열만 작은 크기를 쓴다.
 *
 * 머리 폭은 이름 길이가 아니라 이름 칸 폭(같은 글자 크기의 한글 네 글자)이 정한다. 이름 길이에 따라 머리 폭이 바뀌면 고리가
 * 시작하는 자리가 칸마다 갈린다.
 */
import { bossRingBox } from '../../components/organisms/BossRingPortrait/boss-ring-box'

/** 칸의 크기. 목록 카드와 today 위젯은 `regular`, 보드 열은 `compact` */
export type CellSize = 'regular' | 'compact'

export interface CellMetrics {
  /** 칸의 좌우 안쪽 여백 */
  paddingX: number
  /** 머리와 고리 사이 */
  headGap: number
  /** 보스 고리 하나가 차지하는 폭 */
  ringWidth: number
  /** 고리 안 보스 초상의 지름 */
  portraitSize: number
  /** 난이도 배지 글자 배수의 상한. 넘으면 옆 고리의 배지와 겹친다 */
  badgeMaxScale: number
}

function cellMetrics(paddingX: number, headGap: number, portraitSize: number, badgeMaxScale: number): CellMetrics {
  return { paddingX, headGap, ringWidth: bossRingBox(portraitSize).width, portraitSize, badgeMaxScale }
}

export const CELL_SIZES: Record<CellSize, CellMetrics> = {
  regular: cellMetrics(10, 10, 40, Infinity),
  compact: cellMetrics(6, 6, 32, 1.1),
}

/** 칸의 위아래 안쪽 여백 */
export const CELL_PADDING_Y = 8
/** 머리의 얼굴 지름 */
export const FACE_SIZE = 32
/** 월드 엠블럼 자리. 엠블럼이 없어도 비워 둬서 이름이 칸마다 같은 자리에서 시작한다 */
export const EMBLEM_WIDTH = 14
export const EMBLEM_HEIGHT = 15
/** 엠블럼과 이름 사이 */
export const EMBLEM_GAP = 4
/** 고리 사이 */
export const RING_GAP = 4
/** 한 줄에 둘을 놓을 때 두 칸 사이이자 줄 사이 */
export const PAIR_GAP = 6

/** 머리 폭. 엠블럼 · 간격 · 이름 칸 */
export function characterHeadWidth(nameCellWidth: number): number {
  return EMBLEM_WIDTH + EMBLEM_GAP + nameCellWidth
}

/** 고리를 모두 한 줄에 놓는 칸의 폭. 이보다 좁으면 고리가 다음 줄로 넘어간다 */
export function characterCellMinWidth(bossCount: number, nameCellWidth: number, size: CellSize = 'regular'): number {
  const { paddingX, headGap, ringWidth } = CELL_SIZES[size]
  const rings = bossCount * ringWidth + Math.max(bossCount - 1, 0) * RING_GAP
  return paddingX + characterHeadWidth(nameCellWidth) + headGap + rings + paddingX
}

/**
 * 줄바꿈 상자 안에서 칸 자리가 바라는 폭. 자리는 좌우에 간격의 반씩 안쪽 여백을 두므로 칸 폭에 간격을 더한다.
 *
 * 자리의 폭이 반 칸(`50%`)과 한 줄(`100%`) 사이로 묶여서, 이웃한 두 칸이 모두 반 칸에 들 때만 한 줄에 둘이 선다.
 */
export function characterSlotBasis(bossCount: number, nameCellWidth: number, size: CellSize = 'regular'): number {
  return characterCellMinWidth(bossCount, nameCellWidth, size) + PAIR_GAP
}

/** 칸 묶음을 담는 카드의 좌우 안쪽 여백. 회차 카드와 today 위젯이 같다 */
const CARD_PADDING = 12
/** 태블릿에서 한 열의 가장 좁은 폭 */
const COLUMN_MIN_WIDTH = 240

export interface CharacterColumns {
  /** 한 줄의 열 수 */
  count: number
  /** 한 열의 칸 자리가 쓰는 폭. 칸 폭에 간격을 더한 값이다 */
  slotWidth: number
}

/** 태블릿의 칸 열. 한 열이 240 이상으로 남는 가장 많은 수를 놓는다 */
export function characterColumns(bodyWidthPx: number): CharacterColumns {
  const box = bodyWidthPx - CARD_PADDING * 2 + PAIR_GAP
  const count = Math.max(1, Math.floor(box / (COLUMN_MIN_WIDTH + PAIR_GAP)))
  return { count, slotWidth: box / count }
}

/** 칸이 차지하는 열 수. 고리가 한 줄에 드는 가장 적은 열이고, 한 줄을 다 써도 넘치면 한 줄이다 */
export function characterColumnSpan(bossCount: number, nameCellWidth: number, columns: CharacterColumns): number {
  return Math.min(columns.count, Math.ceil(characterSlotBasis(bossCount, nameCellWidth) / columns.slotWidth))
}

/** 칸 자리의 폭. 반올림하면 한 줄의 합이 100% 를 넘어 마지막 칸이 다음 줄로 내려가므로 버린다 */
export function characterColumnWidth(bossCount: number, nameCellWidth: number, columns: CharacterColumns): `${number}%` {
  return `${Math.floor((10000 * characterColumnSpan(bossCount, nameCellWidth, columns)) / columns.count) / 100}%`
}
