/** 밝힌 곳 옆에 말풍선과 캐릭터를 놓을 위치를 구하는 함수. */
import { FIGURE_HEIGHT } from '../today/widgets/RepresentativeFigure'
import type { AnchorRect } from '../../lib/tutorial-anchor-registry'

/** 말풍선 폭. 좁은 화면은 캐릭터가 설 만큼 줄인다 */
const BUBBLE_WIDTH = 264
/** 캐릭터 가운데에서 묶음 바깥 끝까지 */
const FIGURE_CENTER = 38
/** 캐릭터 칸. 말풍선은 이만큼 비켜 선다 */
const FIGURE_LANE = 94
const EDGE_GAP = 16
/** 밝힌 곳과 말풍선 사이 */
const HOLE_GAP = 10

export const TUTORIAL_FIGURE_SCALE = 1.7
const FIGURE_STAND_HEIGHT = FIGURE_HEIGHT * TUTORIAL_FIGURE_SCALE

export interface TutorialPlacement {
  bubble: { left: number; top: number; width: number }
  /** 캐릭터 발끝의 가운데 */
  figure: { left: number; top: number }
  /** 캐릭터가 말풍선 오른쪽에 서서 왼쪽을 보나 */
  flip: boolean
}

/**
 * @param screen 층의 크기와 위 안전영역
 * @param hole 밝힌 곳
 * @param bubbleHeight 다 찍힌 글로 잰 말풍선 높이
 * @param clearBelow 아래에 놓을 때 밝힌 곳 밑에 더 비우는 높이. 손가락이 밝힌 곳 아래로 나온다
 */
export function placeTutorial(
  screen: { width: number; height: number; safeTop: number },
  hole: AnchorRect,
  bubbleHeight: number,
  clearBelow: number,
): TutorialPlacement {
  const groupWidth = Math.min(FIGURE_LANE + BUBBLE_WIDTH, screen.width - EDGE_GAP * 2)
  const width = groupWidth - FIGURE_LANE
  const center = hole.left + hole.width / 2
  const groupLeft = Math.min(Math.max(center - groupWidth / 2, EDGE_GAP), screen.width - EDGE_GAP - groupWidth)
  // 캐릭터가 밝힌 곳의 반대쪽에 서야 밝힌 곳을 가리지 않는다.
  const flip = center < groupLeft + FIGURE_LANE + 20

  const standing = Math.max(bubbleHeight, FIGURE_STAND_HEIGHT)
  const above = hole.top - HOLE_GAP
  const fitsAbove = above - standing >= screen.safeTop
  const below = Math.min(hole.top + hole.height + HOLE_GAP + clearBelow + standing, screen.height - EDGE_GAP)
  const floor = fitsAbove ? above : below

  return {
    bubble: { left: flip ? groupLeft : groupLeft + FIGURE_LANE, top: floor - bubbleHeight, width },
    figure: { left: flip ? groupLeft + groupWidth - FIGURE_CENTER : groupLeft + FIGURE_CENTER, top: floor + 4 },
    flip,
  }
}
