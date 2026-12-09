/** 보스 고르기의 타일 · 선택 줄 · 난이도 캡슐 치수. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */
import type { ShadowLayer } from '@maple-routine/core/lib/shadow'

/** 타일 초상 한 변. 한 줄에 다섯이 선다 */
export const TILE_PORTRAIT = 48
/** 체크 원 지름. 카드 색 고리 3 을 둘러 초상에서 떼어 낸다 */
export const CHECK_SIZE = 22
export const CHECK_GAP = 3
/** 잠긴 타일의 진하기 */
export const LOCKED_OPACITY = 0.35
/** `등록됨` 알약이 초상 위로 올라가는 거리. 묶음 제목 · 윗줄 타일의 아래 여백보다 크면 글자에 닿는다 */
export const REGISTERED_RISE = 8
/** 알약을 초상에서 떼어 내는 카드 색 고리 */
export const REGISTERED_RING = 2

/** 선택 줄 칸의 폭 · 초상 한 변 · 칸 사이 · 줄 좌우 여백 · 초상 위 여백 */
export const ITEM_WIDTH = 50
export const ITEM_PORTRAIT = 42
export const SLOT_GAP = 10
export const ROW_PAD = 16
export const ROW_TOP = 12
/** 묶음 사이 간격. 선으로 가르지 않는다 */
export const GROUP_GAP = 12
/** 묶음 왼쪽 얼굴 열과 초상 사이. 칸의 가로 자리가 열 폭 + 이만큼 오른쪽이다 */
export const LABEL_GAP = 8
/** 바닥이 본문 위로 드리우는 그림자. 구분선 대신 이것이 둘을 가른다 */
export const TRAY_SHADOW: ShadowLayer = { opacity: 0.23, radius: 12, y: -10 }

/** 초상과 난이도 캡슐 사이 · 화면 가장자리 여백 */
export const CAPSULE_GAP = 10
export const CAPSULE_EDGE_GAP = 8
