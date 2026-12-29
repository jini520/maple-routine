/** 밝힌 곳 옆에 말풍선과 캐릭터를 놓을 위치를 구하는 함수. 앱과 웹이 같은 배치를 쓴다. */

/** 튜토리얼 층의 왼쪽 위에서 잰 위치와 크기 */
export interface AnchorRect {
  left: number
  top: number
  width: number
  height: number
}

export interface TutorialScreen {
  width: number
  height: number
  /** 상태 표시줄이 가리는 높이 */
  safeTop: number
}

/** 화면에 그려지는 캐릭터의 크기 */
export interface FigureSize {
  width: number
  height: number
}

export interface TutorialPlacement {
  bubble: { left: number; top: number; width: number }
  /** 캐릭터 발끝의 가운데 */
  figure: { left: number; top: number }
  /** 캐릭터가 말풍선 오른쪽에 서서 왼쪽을 보나 */
  flip: boolean
}

/** 화면 맨 위에 `튜토리얼 종료하기` 만 놓는 줄의 높이. 데모 화면은 이 줄 아래에서 시작한다 */
export const TUTORIAL_EXIT_ROW = 36

/** 말풍선 폭. 좁은 화면은 캐릭터가 설 만큼 줄인다 */
const BUBBLE_WIDTH = 264
/** 캐릭터 가운데에서 묶음 바깥 끝까지 */
const FIGURE_CENTER = 38
/** 캐릭터 칸. 말풍선은 이만큼 비켜 선다 */
const FIGURE_LANE = 94
const EDGE_GAP = 16
/** 말풍선 바닥에서 캐릭터 발끝까지 */
const FEET_BELOW = 4

/** 위치를 재지 않고 화면 가운데에 놓는 첫 화면의 치수. `edge` 는 화면 가장자리와의 사이다 */
export const TUTORIAL_GROUP = {
  width: FIGURE_LANE + BUBBLE_WIDTH,
  lane: FIGURE_LANE,
  figureCenter: FIGURE_CENTER,
  feetBelow: FEET_BELOW,
  edge: EDGE_GAP,
} as const
/** 밝힌 곳과 말풍선 사이 */
const HOLE_GAP = 10

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

/**
 * 밝힌 곳의 위, 아래, 오른쪽, 왼쪽 차례로 높이나 폭이 되는 곳에 놓는다. 어디에도 못 놓으면 화면 바닥에 붙여 밝힌 곳과 겹친다.
 *
 * @param hole 밝힌 곳
 * @param bubbleHeight 다 찍힌 글로 잰 말풍선 높이
 * @param figureHeight 화면에 그려지는 캐릭터의 높이
 * @param clearBelow 아래에 놓을 때 밝힌 곳 밑에 더 비우는 높이. 손가락이 밝힌 곳 아래로 나온다
 * @param besideFirst 위에 못 놓을 때 아래보다 옆에 먼저 놓나
 */
export function placeTutorial(
  screen: TutorialScreen,
  hole: AnchorRect,
  bubbleHeight: number,
  figureHeight: number,
  clearBelow = 0,
  besideFirst = false,
): TutorialPlacement {
  const groupWidth = Math.min(FIGURE_LANE + BUBBLE_WIDTH, screen.width - EDGE_GAP * 2)
  const standing = Math.max(bubbleHeight, figureHeight)
  const center = hole.left + hole.width / 2
  const lowest = screen.height - EDGE_GAP
  const above = hole.top - HOLE_GAP
  const below = hole.top + hole.height + HOLE_GAP + clearBelow + standing
  const right = hole.left + hole.width + HOLE_GAP * 2
  const left = hole.left - HOLE_GAP * 2 - groupWidth

  const isAbove = above - standing >= screen.safeTop
  const isRight = !isAbove && (besideFirst || below > lowest) && right + groupWidth + EDGE_GAP <= screen.width
  const isBeside = isRight || (!isAbove && below > lowest && left >= EDGE_GAP)
  const middle = Math.max(hole.top, 0) / 2 + Math.min(hole.top + hole.height, screen.height) / 2
  const floor = isAbove ? above : isBeside ? clamp(middle + standing / 2, screen.safeTop + standing, lowest) : Math.min(below, lowest)

  const groupLeft = isRight ? right : isBeside ? left : clamp(center - groupWidth / 2, EDGE_GAP, screen.width - EDGE_GAP - groupWidth)
  // 캐릭터가 밝힌 곳의 반대쪽에 서야 밝힌 곳을 가리지 않는다.
  const flip = center < groupLeft + FIGURE_LANE + 20

  return {
    bubble: { left: flip ? groupLeft : groupLeft + FIGURE_LANE, top: floor - bubbleHeight, width: groupWidth - FIGURE_LANE },
    figure: { left: flip ? groupLeft + groupWidth - FIGURE_CENTER : groupLeft + FIGURE_CENTER, top: floor + FEET_BELOW },
    flip,
  }
}

/**
 * 밝힌 곳이 없는 단계 시작의 말풍선과 캐릭터를 화면 가운데에 놓는다.
 *
 * @param bubbleHeight 다 찍힌 글로 잰 말풍선 높이
 */
export function placeTutorialCenter(screen: TutorialScreen, bubbleHeight: number): TutorialPlacement {
  const groupWidth = Math.min(FIGURE_LANE + BUBBLE_WIDTH, screen.width - EDGE_GAP * 2)
  const groupLeft = (screen.width - groupWidth) / 2
  const top = Math.max(screen.safeTop, (screen.height - bubbleHeight) / 2)
  return {
    bubble: { left: groupLeft + FIGURE_LANE, top, width: groupWidth - FIGURE_LANE },
    figure: { left: groupLeft + FIGURE_CENTER, top: top + bubbleHeight + FEET_BELOW },
    flip: false,
  }
}

/** 말풍선과 캐릭터를 함께 두른 네모 */
export function tutorialGroupOf({ bubble, figure }: TutorialPlacement, bubbleHeight: number, size: FigureSize): AnchorRect {
  const left = Math.min(bubble.left, figure.left - size.width / 2)
  const top = Math.min(bubble.top, figure.top - size.height)
  const right = Math.max(bubble.left + bubble.width, figure.left + size.width / 2)
  const bottom = Math.max(bubble.top + bubbleHeight, figure.top)
  return { left, top, width: right - left, height: bottom - top }
}

/** 두 네모 사이의 거리. 겹치면 0 이다 */
export function distanceBetween(a: AnchorRect, b: AnchorRect): number {
  const across = Math.max(0, b.left - (a.left + a.width), a.left - (b.left + b.width))
  const down = Math.max(0, b.top - (a.top + a.height), a.top - (b.top + b.height))
  return Math.hypot(across, down)
}
