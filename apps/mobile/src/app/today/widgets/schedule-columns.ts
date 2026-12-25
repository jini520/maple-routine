/**
 * 태블릿 가로에서 남은 스케줄의 세로 열. 앱과 브라우저 판이 함께 쓴다.
 */
import { OVER_FRAME } from '@maple-routine/core/lib/face-crop'

/** 이만큼부터 캐릭터마다 세로 열이다. 하나 · 둘이 여섯 명 폭의 열로 서면 위젯의 대부분이 비어서 줄로 둔다. 웹과 같다 */
const COLUMN_FROM = 3
/** 한 번에 보이는 열. 열 폭은 캐릭터 수와 상관없이 이만큼일 때의 폭이고, 넘치면 옆으로 넘긴다 */
const COLUMNS_SHOWN = 6

/** 열 사이 */
export const COLUMN_GAP_PX = 8
/** 위젯 안쪽 좌우 여백(`p-3.5`) */
export const WIDGET_PADDING_PX = 14
/** 열 머리의 얼굴 지름 */
export const COLUMN_FACE_PX = 32
/** 열 위 끝에서 얼굴까지(`pt-2`) */
const COLUMN_PADDING_TOP_PX = 8

/** 열 위로 나온 머리의 높이. 가로 스크롤은 상자 밖을 자르므로 이만큼 위를 비워야 머리가 잘리지 않는다 */
export const HEAD_ROOM_PX = OVER_FRAME.top * COLUMN_FACE_PX - COLUMN_PADDING_TOP_PX

/** 캐릭터 수로 정하는 모양. `rows` 는 폰과 같은 줄, `scroll` 은 옆으로 넘기는 열이다 */
export function scheduleShapeOf(count: number): 'rows' | 'columns' | 'scroll' {
  if (count < COLUMN_FROM) return 'rows'
  return count > COLUMNS_SHOWN ? 'scroll' : 'columns'
}

/** 열 하나의 폭 */
export function columnWidthPx(bodyWidthPx: number): number {
  return Math.floor((bodyWidthPx - WIDGET_PADDING_PX * 2 - COLUMN_GAP_PX * (COLUMNS_SHOWN - 1)) / COLUMNS_SHOWN)
}
