import type { ReactNode } from 'react'

/**
 * 웹 디자인 시스템 아티팩트의 부품 카드 하나. `height` 는 카드 줄의 처음 높이(px)이고 내용이 크면 아티팩트가 늘린다. `width` 는 카드를
 * 그릴 폭(px)이고, 칸보다 넓으면 아티팩트가 줄여 보인다. 페이지 폭에 맞춘 넓은 부품에 준다
 */
export interface Card {
  readonly height: number
  readonly width?: number
  readonly render: () => ReactNode
}

/** 부품 파일 하나의 카드. 키는 그 파일이 내보내는 부품 이름 */
export type Cards = Readonly<Record<string, Card>>
