/** 시 · 분 휠의 칸 치수와 날짜 열 여백. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */

/** 가운데 칸 높이. 위아래로 한 칸씩 더 보인다 */
export const ITEM_HEIGHT = 32
export const VISIBLE_ITEM_COUNT = 3
export const COLUMN_WIDTH = 56
// 3D 원통 휠의 실제 높이와 이웃 줄 자리. 라이브러리가 칸을 45° 씩 기울여 그려서 칸 높이의 배수가 아니다.
export const PICKER_HEIGHT = ITEM_HEIGHT * (1 + Math.SQRT2)
export const NEAR_ROW_Y = (ITEM_HEIGHT * (1 + Math.SQRT1_2)) / 2
export const FAR_ROW_Y = ITEM_HEIGHT * (0.5 + Math.SQRT1_2)

/** 날짜 열의 글자와 시 열 사이 */
export const DAY_COLUMN_GAP = 4
/** 가운데 띠 왼쪽 끝과 날짜 글자 사이. 없으면 글자가 띠 모서리에 붙는다 */
export const DAY_COLUMN_INSET = 8
