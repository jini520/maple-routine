/** 꼬리(`PopoverCaret`)의 폭 · 높이. 높이 중 `CARET_OVERLAP` 은 상자 변 안에 겹친다 */
export const CARET_WIDTH = 12
export const CARET_HEIGHT = 7
/** 밑변이 상자 변과 맞닿기만 하면 그 사이에 틈이 보여 1 겹친다 */
export const CARET_OVERLAP = 1
/** 꼬리가 상자 끝에서 띄우는 최소 거리. 이보다 가면 반경 12 모서리의 둥근 곳에 걸린다 */
const CARET_INSET = 10

export interface PopoverAnchorInput {
  /** 팝오버가 들어갈 컨테이너(카드)의 폭 */
  containerWidth: number
  /** 트리거 중심의 x. 컨테이너 왼쪽 변 기준 */
  anchorCenterX: number
  popoverWidth: number
  /** 컨테이너 좌우로 남길 최소 여백 */
  edgeGap: number
  /** 꼬리(caret) 한 변 */
  caretSize: number
}

export interface PopoverAnchorGeometry {
  /** 컨테이너 기준 팝오버 left */
  left: number
  /** 팝오버 기준 꼬리 left */
  caretLeft: number
}

/**
 * 트리거 x에 맞춘 팝오버와 꼬리 위치.
 *
 * 트리거가 컨테이너 가장자리 쪽에 있으면 팝오버를 그대로 두면 밖으로 나간다. 팝오버는 `edgeGap`
 * 안쪽으로 clamp하고 **꼬리만 트리거를 지목**한다. 그래서 clamp된 상황에서도 "어느 것을 눌러서 뜬
 * 설명인지"가 남는다. 꼬리도 팝오버 모서리를 넘지 않게 제한한다(넘으면 둥근 모서리에 잘린다).
 *
 * 보스 수익 카드에서 이 계산이 필요한 이유: 트리거(실패 아이콘)가 금액 위에 붙어 있고 **금액은
 * 자릿수에 따라 폭이 변해** 트리거 x를 고정값으로 알 수 없다.
 */
export function anchorPopover(input: PopoverAnchorInput): PopoverAnchorGeometry {
  const { containerWidth, anchorCenterX, popoverWidth, edgeGap, caretSize } = input

  const maxLeft = Math.max(edgeGap, containerWidth - popoverWidth - edgeGap)
  // 트리거가 팝오버 왼쪽에서 살짝 안쪽에 오도록 두고(왼쪽 정렬보다 자연스럽다) 범위로 자른다.
  const left = Math.min(Math.max(anchorCenterX - 24, edgeGap), maxLeft)

  return { left, caretLeft: caretOffsetOf(anchorCenterX - left, popoverWidth, caretSize, CARET_INSET) }
}

/** 상자 한 변을 따라 꼬리가 서는 자리. 앵커를 가리키되 상자 끝의 둥근 곳(`inset`) 안쪽에서 멈춘다 */
function caretOffsetOf(anchorInBox: number, boxLength: number, caretSize: number, inset: number): number {
  return Math.min(Math.max(anchorInBox - caretSize / 2, inset), boxLength - inset - caretSize)
}

/**
 * 앵커 가운데에 맞춰 뜨는 말풍선과 꼬리 위치. 차트 밖으로 나가면 상자만 안쪽으로 밀고 꼬리는 앵커를 따라간다.
 *
 * @example
 * centerBubble({ containerWidth: width, anchorCenterX: x, bubbleWidth: tipWidth ?? 0, caretSize: CARET_WIDTH, caretInset: TIP_CARET_INSET })
 */
export function centerBubble(input: {
  containerWidth: number
  anchorCenterX: number
  bubbleWidth: number
  caretSize: number
  /** 컨테이너 끝에서 띄울 거리 */
  edgeGap?: number
  /** 꼬리가 상자 끝에서 띄우는 최소 거리. 상자 모서리 반경에 맞춘다 */
  caretInset?: number
}): PopoverAnchorGeometry {
  const edgeGap = input.edgeGap ?? 0
  const maxLeft = input.containerWidth - edgeGap - input.bubbleWidth
  const left = Math.max(edgeGap, Math.min(input.anchorCenterX - input.bubbleWidth / 2, maxLeft))
  return {
    left,
    caretLeft: caretOffsetOf(input.anchorCenterX - left, input.bubbleWidth, input.caretSize, input.caretInset ?? CARET_INSET),
  }
}

/** 옆에 뜬 말풍선의 자리. `side` 는 상자가 앵커의 어느 쪽에 섰는지이고, 꼬리는 그 반대 변에 붙는다 */
export interface SideBubbleGeometry {
  side: 'left' | 'right'
  /** 컨테이너 기준 상자 left · top */
  left: number
  top: number
  /** 상자 기준 꼬리 top */
  caretTop: number
}

/**
 * 앵커 옆에 뜨는 말풍선과 꼬리 위치. 왼쪽을 먼저 쓰고, 왼쪽에 안 들어가면 오른쪽이다. 둘 다 모자라면 넓은 쪽에 서서
 * 컨테이너 안으로 민다. 상자는 앵커 높이의 가운데에 서되 컨테이너 위아래를 넘지 않게 밀고, 꼬리만 앵커 높이를 따라간다.
 *
 * @example
 * sideBubble({ containerWidth: width, containerHeight: CHART_HEIGHT, anchorLeft: pointX - POINT_RADIUS, anchorRight: pointX + POINT_RADIUS,
 *   anchorY: y(selected === null ? 0 : points[selected]), bubbleWidth: bubbleSize?.width ?? 0, bubbleHeight: bubbleSize?.height ?? 0, gap: BUBBLE_GAP, caretInset: BUBBLE_CARET_INSET })
 */
export function sideBubble(input: {
  containerWidth: number
  containerHeight: number
  /** 앵커의 왼쪽 · 오른쪽 변 x. 컨테이너 왼쪽 변 기준 */
  anchorLeft: number
  anchorRight: number
  /** 꼬리가 가리킬 높이. 컨테이너 위 변 기준 */
  anchorY: number
  bubbleWidth: number
  bubbleHeight: number
  /** 꼬리 끝과 앵커 사이 */
  gap: number
  /** 꼬리가 상자 위아래 끝에서 띄우는 최소 거리. 상자 모서리 반경에 맞춘다 */
  caretInset?: number
}): SideBubbleGeometry {
  const reach = CARET_HEIGHT - CARET_OVERLAP + input.gap
  const leftRoom = input.anchorLeft - reach
  const rightRoom = input.containerWidth - input.anchorRight - reach
  const side = leftRoom >= input.bubbleWidth || (rightRoom < input.bubbleWidth && leftRoom >= rightRoom) ? 'left' : 'right'
  const preferred = side === 'left' ? input.anchorLeft - reach - input.bubbleWidth : input.anchorRight + reach
  const left = Math.max(0, Math.min(preferred, input.containerWidth - input.bubbleWidth))
  const top = Math.max(0, Math.min(input.anchorY - input.bubbleHeight / 2, input.containerHeight - input.bubbleHeight))
  return {
    side,
    left,
    top,
    caretTop: caretOffsetOf(input.anchorY - top, input.bubbleHeight, CARET_WIDTH, input.caretInset ?? CARET_INSET),
  }
}
