import type { ReactNode } from 'react'

/**
 * 앱 디자인 시스템 아티팩트의 부품 카드 하나. `height` 는 카드 줄의 처음 높이(px)이고 내용이 크면 아티팩트가 늘린다. `width` 는 카드를
 * 그릴 폭(px)이고, 칸보다 넓으면 아티팩트가 줄여 보인다
 */
export interface Card {
  readonly height: number
  readonly width?: number
  readonly render: () => ReactNode
}

/** 부품 폴더 하나의 카드. 키는 그 부품 폴더의 이름 하나 */
export type Cards = Readonly<Record<string, Card>>
