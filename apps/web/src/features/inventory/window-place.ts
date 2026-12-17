/** 창의 폭. 시안의 다섯 칸 판에 맞춘 값이다 */
export const INVENTORY_WINDOW_WIDTH = 312
/** 펼친 창의 높이. 머리 40 · 탭 26 · 여섯 줄 판 353 · 바닥 51 이다 */
export const INVENTORY_WINDOW_HEIGHT = 470
/** 접은 창의 높이. 머리 한 줄이다 */
export const INVENTORY_WINDOW_COLLAPSED_HEIGHT = 40
/** 처음 자리에서 화면 오른쪽 · 아래 끝과 띄우는 폭 */
const INSET = 24

/** 창의 왼쪽 위. 화면 좌표다 */
export interface WindowPoint {
  readonly x: number
  readonly y: number
}

/**
 * 창의 왼쪽 위. 옮기기 전(`moved` 가 `null`)이면 화면 오른쪽 아래에 24 띄워 붙어서, 접으면 머리가 아래로 내려간다. 옮긴 자리는 왼쪽 위를
 * 지킨다. 어느 쪽이든 창 전체를 화면 안에 가둔다. 밖으로 나가면 머리를 잡을 수 없어 다시 옮기지 못한다.
 *
 * @example placeInventoryWindow(moved, collapsed, { width: innerWidth, height: innerHeight })
 */
export function placeInventoryWindow(
  moved: WindowPoint | null,
  collapsed: boolean,
  viewport: { readonly width: number; readonly height: number },
): WindowPoint {
  const height = collapsed ? INVENTORY_WINDOW_COLLAPSED_HEIGHT : INVENTORY_WINDOW_HEIGHT
  const right = Math.max(0, viewport.width - INVENTORY_WINDOW_WIDTH)
  const bottom = Math.max(0, viewport.height - height)
  const wanted = moved ?? { x: right - INSET, y: bottom - INSET }
  return { x: Math.min(Math.max(0, wanted.x), right), y: Math.min(Math.max(0, wanted.y), bottom) }
}
