import type { FixedFrame } from './fixed-frame'

/** 칸과 판 사이. 꼬리가 이 사이에 든다 */
const GAP = 8
/** 보이는 곳의 끝과 판 사이에 남기는 여백 */
const EDGE = 8

/** 칸에 붙는 판의 자리. 판의 기준 상자(`fixedFrameOf`) 안에서 센다 */
export interface FieldPanelPlace {
  readonly left: number
  /** 칸 위에 서는가 */
  readonly above: boolean
  /** 칸 아래에 서면 기준 상자 위끝에서 판 위끝까지, 칸 위에 서면 기준 상자 아래끝에서 판 아래끝까지 */
  readonly offset: number
  /** 선 쪽에서 판이 쓸 수 있는 높이 */
  readonly room: number
}

/**
 * 칸에 붙는 판의 자리. 지금 선 쪽에 다 들어가면 그대로 서고, 아니면 칸 위와 아래 가운데 넓은 쪽에 선다. 칠 때마다 줄 수가 바뀌는 목록이 위아래로
 * 옮겨 다니지 않게 하려는 것이다.
 *
 * @param field 칸의 화면 좌표
 * @param height 줄이지 않은 판의 높이
 * @param visible 기준 상자 안에서 보이는 세로 범위(`visibleRangeOf`)
 * @param above 판이 지금 칸 위에 서 있는가
 * @example placeFieldPanel(rect, 101, frame, visibleRangeOf(frame), false)
 */
export function placeFieldPanel(
  field: Pick<DOMRect, 'left' | 'top' | 'bottom'>,
  height: number,
  frame: FixedFrame,
  visible: { readonly top: number; readonly bottom: number },
  above: boolean,
): FieldPanelPlace {
  const top = field.top - frame.top - GAP
  const bottom = field.bottom - frame.top + GAP
  const roomAbove = top - visible.top - EDGE
  const roomBelow = visible.bottom - EDGE - bottom
  const up = height <= (above ? roomAbove : roomBelow) ? above : roomAbove > roomBelow
  return { left: field.left - frame.left, above: up, offset: up ? frame.height - top : bottom, room: Math.max(0, up ? roomAbove : roomBelow) }
}
