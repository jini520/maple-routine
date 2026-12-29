// 캐릭터 칸의 가장 작은 폭과, 이웃한 두 칸이 반 칸에 들면 한 줄에 둘을 놓는 규칙.
import { BADGE_SPILL } from '../../../components/organisms/BossRingPortrait/boss-ring-box'
import { TEXT_SIZE_SCALE, TEXT_SIZES } from '@maple-routine/core/lib/text-size'
import { resolveScreenLayout } from '../../../lib/resolve-screen-layout'
import {
  CELL_SIZES,
  characterCellMinWidth,
  characterColumns,
  characterColumnSpan,
  characterSlotBasis,
  PAIR_GAP,
  RING_GAP,
  type CellSize,
} from '../character-cell-metrics'

/** Figma 의 이름 칸(Noto Sans KR 한글 네 글자) */
const FIGMA_NAME_CELL = 37
/** 앱의 이름 칸(Pretendard SemiBold 10 의 한글 네 글자. 한 글자 1770/2048 em) */
const APP_NAME_CELL = 4 * 10 * (1770 / 2048)

/**
 * 줄바꿈 상자가 칸 자리를 줄에 놓는 차례. 자리마다 `clamp(basis, 반, 한 줄)` 를 차지하고, 줄에 남은 폭에 안 들면 다음 줄로 간다.
 * 상자는 좌우로 간격의 반씩 넓고 자리는 그만큼 안쪽 여백을 둔다.
 */
function rowsOf(bossCounts: number[], innerWidth: number, nameCell: number, size: CellSize = 'regular'): number[][] {
  const box = innerWidth + PAIR_GAP
  const rows: number[][] = []
  let used = Infinity
  bossCounts.forEach((count, index) => {
    const slot = Math.min(Math.max(characterSlotBasis(count, nameCell, size), box / 2), box)
    if (used + slot > box) {
      rows.push([index])
      used = slot
    } else {
      rows[rows.length - 1].push(index)
      used += slot
    }
  })
  return rows
}

describe('characterCellMinWidth', () => {
  it('보스가 하나면 여백 · 머리 · 간격 · 고리 하나이고, 하나 늘 때마다 56 이 는다', () => {
    expect(characterCellMinWidth(1, FIGMA_NAME_CELL)).toBe(137)
    expect(characterCellMinWidth(2, FIGMA_NAME_CELL) - characterCellMinWidth(1, FIGMA_NAME_CELL)).toBe(56)
    expect(characterCellMinWidth(4, FIGMA_NAME_CELL) - characterCellMinWidth(1, FIGMA_NAME_CELL)).toBe(56 * 3)
  })

  it('보드의 작은 칸은 보스가 하나면 117 이고, 하나 늘 때마다 48 이 는다', () => {
    expect(characterCellMinWidth(1, FIGMA_NAME_CELL, 'compact')).toBe(117)
    expect(characterCellMinWidth(4, FIGMA_NAME_CELL, 'compact') - characterCellMinWidth(1, FIGMA_NAME_CELL, 'compact')).toBe(48 * 3)
  })

  // 머리 폭은 이름 길이가 아니라 글자 크기가 정한다. 글자 크기 설정이 커지면 이름 칸과 함께 넓어진다.
  it('이름 칸이 넓어지면 그만큼 넓어진다', () => {
    expect(characterCellMinWidth(1, FIGMA_NAME_CELL * 1.2) - characterCellMinWidth(1, FIGMA_NAME_CELL)).toBeCloseTo(
      FIGMA_NAME_CELL * 0.2,
    )
  })
})

describe.each([
  ['Figma', FIGMA_NAME_CELL],
  ['앱', APP_NAME_CELL],
])('한 줄에 캐릭터 둘 (%s 이름 칸)', (_, nameCell) => {
  // 폭 390 화면의 목록 카드 안은 334 이고 반은 164 다.
  it('폭 390 목록 카드에서는 보스가 하나인 이웃끼리 둘씩 선다', () => {
    expect(rowsOf([1, 1, 1], 334, nameCell)).toEqual([[0, 1], [2]])
  })

  it('보스가 둘 이상인 캐릭터는 한 줄을 다 쓰고, 이웃끼리만 짝을 짓는다', () => {
    expect(rowsOf([2, 1, 1], 334, nameCell)).toEqual([[0], [1, 2]])
    expect(rowsOf([1, 2, 1], 334, nameCell)).toEqual([[0], [1], [2]])
  })

  // 열 292 의 카드 안은 268 이다.
  it('보드 카드(안 268)의 작은 칸은 보스가 하나인 이웃끼리 둘씩 서고, 보스 넷까지 한 줄에 든다', () => {
    expect(rowsOf([1, 1, 4, 1], 268, nameCell, 'compact')).toEqual([[0, 1], [2], [3]])
    expect(characterCellMinWidth(4, nameCell, 'compact')).toBeLessThanOrEqual(268)
  })

  it('폭 320 화면의 today 위젯(안 264)은 한 줄에 하나다', () => {
    expect(rowsOf([1, 1], 264, nameCell)).toEqual([[0], [1]])
  })

  // 고리가 넘치면 칸 안에서 다음 줄로 넘기므로, 고리가 많아도 칸이 카드 밖으로 넘치지 않는다.
  it('고리가 한 줄에 다 안 드는 칸도 한 줄 폭을 넘지 않는다', () => {
    expect(rowsOf([8, 1], 334, nameCell)).toEqual([[0], [1]])
  })
})

describe('난이도 배지', () => {
  // 가장 넓은 `익스트림` 배지. 앱 글꼴(Pretendard Bold) 9 의 네 글자 32.2 에 좌우 여백 · 테두리 12 를 더한다. 기본 크기의 44.2 가
  // 작은 칸의 고리 44 보다 넓어서, 배지 자리를 고리 폭에 묶으면 두 줄이 된다.
  const extremeBadgeWidth = (scale: number) => 32.2 * scale + 12

  it.each(['regular', 'compact'] as const)('%s 칸의 배지는 어느 글자 크기에서도 한 줄이고 옆 배지와 겹치지 않는다', (size) => {
    const { ringWidth, badgeMaxScale } = CELL_SIZES[size]
    for (const textSize of TEXT_SIZES) {
      const width = extremeBadgeWidth(Math.min(TEXT_SIZE_SCALE[textSize], badgeMaxScale))
      expect(width).toBeLessThanOrEqual(ringWidth + 2 * BADGE_SPILL)
      expect(width).toBeLessThanOrEqual(ringWidth + RING_GAP)
    }
  })
})

describe('태블릿의 캐릭터 칸 열', () => {
  const bodyOf = (width: number): number =>
    resolveScreenLayout({ windowWidthPx: width, windowHeightPx: 1000, insetRightPx: 0, platform: 'ios' }).bodyWidthPx

  it.each([600, 702, 744, 820, 930, 1024, 1180, 1366])('창 폭 %i 에서 한 열은 240 이상이고 한 열을 더 두면 240 이 안 된다', (width) => {
    const { count, slotWidth } = characterColumns(bodyOf(width))

    expect(slotWidth - PAIR_GAP).toBeGreaterThanOrEqual(240)
    expect((slotWidth * count) / (count + 1) - PAIR_GAP).toBeLessThan(240)
  })

  it.each([600, 702, 744, 820, 930, 1024, 1180, 1366])('창 폭 %i 에서 칸은 고리가 한 줄에 드는 가장 적은 열을 차지하고, 한 줄을 넘지 않는다', (width) => {
    const columns = characterColumns(bodyOf(width))
    for (const bossCount of [1, 2, 3, 4, 5, 12]) {
      const span = characterColumnSpan(bossCount, APP_NAME_CELL, columns)
      const slot = characterCellMinWidth(bossCount, APP_NAME_CELL) + PAIR_GAP

      expect(span).toBeLessThanOrEqual(columns.count)
      if (span < columns.count) expect(span * columns.slotWidth).toBeGreaterThanOrEqual(slot)
      if (span > 1) expect((span - 1) * columns.slotWidth).toBeLessThan(slot)
    }
  })
})
