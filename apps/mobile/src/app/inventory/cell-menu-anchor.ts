/** 칸 메뉴 팝오버의 자리. 앱 화면과 디자인 시스템의 브라우저 판이 함께 쓴다 */
import { CARET_HEIGHT, CARET_OVERLAP } from '@maple-routine/core/lib/popover-anchor'

import type { PopoverAnchorRect } from '../../hooks/useAnchoredPopover'

/** 칸 가운데에 서는 아이템 그림의 한 변 */
export const CELL_ICON_SIZE = 36

/** 메뉴 상자와 앵커 사이. 꼬리가 상자 밖으로 내미는 만큼이라 꼬리 끝이 앵커에 닿는다 */
export const CELL_MENU_GAP = CARET_HEIGHT - CARET_OVERLAP

/**
 * 칸 메뉴가 붙을 앵커. 아랫변은 그림의 아랫변이다. 칸 안의 그림 아래에 여백이 있어서 칸에 붙이면 메뉴가 누른 아이템에서 멀어 보인다.
 * 윗변은 칸 그대로다. 그림에 맞추면 위로 열린 메뉴가 칸 위쪽의 얼굴과 경로 글자를 덮는다.
 *
 * @param cell 칸의 자리. 칸은 네모이고 그림은 그 가운데에 선다
 * @example <AnchoredPopover anchor={rect === null ? null : cellMenuAnchorOf(rect)} gap={CELL_MENU_GAP} … />
 */
export function cellMenuAnchorOf(cell: PopoverAnchorRect): PopoverAnchorRect {
  return { ...cell, height: (cell.height + CELL_ICON_SIZE) / 2 }
}
