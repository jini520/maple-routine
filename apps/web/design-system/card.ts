import type { ReactNode } from 'react'

/** 웹 디자인 시스템 아티팩트의 부품 카드 하나. `height` 는 카드 줄의 처음 높이(px)이고, 내용이 크면 아티팩트가 늘린다 */
export interface Card {
  readonly height: number
  readonly render: () => ReactNode
}

/** 부품 파일 하나의 카드. 키는 그 파일이 내보내는 부품 이름 */
export type Cards = Readonly<Record<string, Card>>
