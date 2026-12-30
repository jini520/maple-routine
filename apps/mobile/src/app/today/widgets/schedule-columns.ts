/**
 * 태블릿에서 남은 스케줄을 한 줄에 몇 칸 놓을지와 칸의 폭. 앱과 브라우저 판이 함께 쓴다.
 */
import type { ScreenLayoutKind } from '../../../lib/resolve-screen-layout'

/** 칸 사이이자 줄 사이 */
export const COLUMN_GAP_PX = 8
/** 위젯 안쪽 좌우 여백(`p-3.5`) */
const WIDGET_PADDING_PX = 14

/** 한 줄에 놓는 칸. 웹 today 의 중간 폭 · 넓은 폭과 같다 */
const COLUMNS_PER_LINE = { mid: 2, wide: 3 } as const

/**
 * 한 줄에 놓는 칸의 수. 캐릭터가 그보다 적으면 있는 칸끼리 폭을 나눠 쓰도록 캐릭터 수다.
 *
 * @returns 태블릿이 아니면 `null`. 눌러 펼치는 행으로 그린다
 */
export function columnsPerLine(kind: ScreenLayoutKind, count: number): number | null {
  return kind === 'mid' || kind === 'wide' ? Math.min(COLUMNS_PER_LINE[kind], count) : null
}

/** 칸 하나의 폭. 마지막 줄의 칸이 모자라도 윗줄과 같은 폭이다 */
export function columnWidthPx(bodyWidthPx: number, perLine: number): number {
  return Math.floor((bodyWidthPx - WIDGET_PADDING_PX * 2 - COLUMN_GAP_PX * (perLine - 1)) / perLine)
}
