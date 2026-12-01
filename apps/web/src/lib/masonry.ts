/** 격자에 놓을 카드 하나. 높이는 잰 값이고, 재기 전에는 어림값이다 */
export interface MasonryCell {
  /** 차지할 열 수. 격자의 열보다 크면 격자 폭으로 줄인다 */
  readonly span: 1 | 2
  readonly height: number
}

export interface MasonryPlacement {
  /** 왼쪽 첫 열이 0 */
  readonly column: number
  readonly span: number
  readonly top: number
}

/**
 * 벽돌 쌓기 배치. 카드를 차례대로, 가장 위에 놓을 수 있는 자리에 놓는다. 두 열 카드는 두 열 가운데 낮은 쪽이 아니라 높은 쪽 아래에
 * 선다. 높이가 같으면 왼쪽이다.
 *
 * 차례를 지켜야 캐릭터가 추적 차례대로 읽히고, 짧은 열부터 채워야 카드 사이에 큰 빈 칸이 남지 않는다.
 *
 * @param columns 격자의 열 수
 * @param rowGap 위아래 카드 사이 간격
 * @returns 카드마다의 자리와 격자 전체 높이
 * @example placeMasonry(cards.map((card) => ({ span: card.span, height: heights[card.key] ?? card.estimate })), 3, 16)
 */
export function placeMasonry(
  cells: readonly MasonryCell[],
  columns: number,
  rowGap: number,
): { readonly placements: MasonryPlacement[]; readonly height: number } {
  const bottoms = Array.from({ length: columns }, () => 0)
  const placements = cells.map((cell) => {
    const span = Math.min(cell.span, columns)
    let column = 0
    let top = Number.POSITIVE_INFINITY
    for (let start = 0; start + span <= columns; start += 1) {
      const candidate = Math.max(...bottoms.slice(start, start + span))
      if (candidate < top) {
        top = candidate
        column = start
      }
    }
    for (let index = column; index < column + span; index += 1) bottoms[index] = top + cell.height + rowGap
    return { column, span, top }
  })
  const height = cells.length === 0 ? 0 : Math.max(...bottoms) - rowGap
  return { placements, height }
}
