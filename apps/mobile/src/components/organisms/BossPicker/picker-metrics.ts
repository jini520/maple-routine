/** 보스 고르기의 타일 · 선택 줄 · 난이도 캡슐 치수. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */
import type { ShadowLayer } from '@maple-routine/core/lib/shadow'
import { bossRingBox, bossRingDiameter } from '../BossRingPortrait/boss-ring-box'

/** 타일 초상 한 변. 한 줄에 다섯이 선다 */
export const TILE_PORTRAIT = 48
/** 한 줄의 타일 수 */
export const TILES_PER_ROW = 5
/** 잠긴 타일의 진하기 */
export const LOCKED_OPACITY = 0.35
/** `등록됨` 알약이 초상 위로 올라가는 거리. 묶음 제목 · 윗줄 타일의 아래 여백보다 크면 글자에 닿는다 */
export const REGISTERED_RISE = 8
/** 알약을 초상에서 떼어 내는 카드 색 고리 */
export const REGISTERED_RING = 2

/** 이웃한 고른 타일의 고리 사이에 남기는 최소 폭 */
const RING_MIN_GAP = 2

/**
 * 고른 타일의 초상과 난이도 고리를 줄이는 배율. 타일이 고리보다 좁으면 이웃한 두 고리가 겹쳐, 사이가 `RING_MIN_GAP` 남는 크기로 맞춘다.
 *
 * @param rowWidth 타일 한 줄의 폭. 재기 전이면 `null`
 */
export function pickedTileScale(rowWidth: number | null): number {
  return rowWidth === null ? 1 : Math.min(1, (rowWidth / TILES_PER_ROW - RING_MIN_GAP) / bossRingDiameter(TILE_PORTRAIT))
}

/** 선택 줄의 초상 한 변 · 고리 자리의 폭 · 고리 사이 */
export const ITEM_PORTRAIT = 38
export const ITEM_WIDTH = bossRingBox(ITEM_PORTRAIT).width
export const SLOT_GAP = 6
/** 선택 줄의 좌우 · 위 · 아래 여백 */
export const ROW_PAD = 16
export const ROW_TOP = 12
export const ROW_BOTTOM = 16
/** 캐릭터 카드의 안쪽 여백과 카드 사이 */
export const CARD_PADDING = { paddingLeft: 8, paddingRight: 12, paddingVertical: 8 }
export const CARD_GAP = 8
/** 카드 왼쪽 얼굴 열과 첫 고리 사이 */
export const LABEL_GAP = 8
/** 바닥이 본문 위로 드리우는 그림자. 구분선 대신 이것이 둘을 가른다 */
export const TRAY_SHADOW: ShadowLayer = { opacity: 0.23, radius: 12, y: -10 }

/** 초상과 난이도 캡슐 사이 · 화면 가장자리 여백 */
export const CAPSULE_GAP = 10
export const CAPSULE_EDGE_GAP = 8
