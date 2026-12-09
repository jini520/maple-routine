import type { ReactNode } from 'react'

/**
 * 앱 디자인 시스템 아티팩트의 부품 카드 하나. `height` 는 카드 줄의 처음 높이(px)이고 내용이 크면 아티팩트가 늘린다. `width` 는 카드를
 * 그릴 폭(px)이고, 칸보다 넓으면 아티팩트가 줄여 보인다. 폭은 둘레 여백을 포함하므로 내용 폭에서 `cardWidth` 로 구한다
 */
export interface Card {
  readonly height: number
  readonly width?: number
  readonly render: () => ReactNode
}

/** 부품 폴더 하나의 카드. 키는 그 부품 폴더의 이름 하나 */
export type Cards = Readonly<Record<string, Card>>

/** 카드 문서가 내용 둘레에 두는 여백(px) */
export const CARD_INSET_PX = 16

/**
 * 내용 폭에 둘레 여백을 더한 카드 폭. 내용 폭을 그대로 카드 폭으로 적으면 오른쪽 여백만큼 내용이 잘린다
 * @example width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx)
 */
export function cardWidth(contentPx: number): number {
  return contentPx + CARD_INSET_PX * 2
}
