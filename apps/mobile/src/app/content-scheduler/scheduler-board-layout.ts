/** 스케줄러 두 화면의 타일 배치와 관리 화면의 태블릿 배치. 앱과 디자인 시스템의 브라우저 판이 함께 읽는다 */
import { TABLET_MIN_WIDTH_PX, isTabletLayout, type ScreenLayout } from '../../lib/resolve-screen-layout'

/** 타일 사이. 한 줄에 선 묶음 사이도 이 값이라 위아래 줄의 타일 끝이 한 선에 맞는다 */
export const TILE_GAP_PX = 8

/** 타일 안 글자의 배수 상한. 타일 높이 74 에 가장 높은 타일(숫자 · 지역 줄 · 내용 줄)이 들어가는 배수 */
export const TILE_TEXT_MAX_SCALE = 1.1

/** 넓은 화면의 가장 좁은 타일. `성실한 조사에 대한 보답` 이 아이콘 옆 한 줄에 들어가는 폭 */
const TILE_MIN_WIDTH_PX = 148

const NARROW_COLUMNS = 2
const MIN_WIDE_COLUMNS = 4

/** 태블릿 판의 좌우 안쪽 여백(`p-4`) */
const BOARD_PADDING_PX = 16

function tileAreaWidthPx(layout: ScreenLayout): number {
  return isTabletLayout(layout) ? layout.bodyWidthPx - BOARD_PADDING_PX * 2 : layout.bodyWidthPx
}

/** 한 줄의 타일 수. 넓은 화면은 넷부터이고, 타일이 가장 좁은 폭보다 좁아지지 않는 만큼 늘린다 */
function tileColumns(layout: ScreenLayout, textScale: number): number {
  if (layout.contentWidthPx < TABLET_MIN_WIDTH_PX) return NARROW_COLUMNS
  // 글자를 줄여도 아이콘 · 배지 · 여백은 그대로라 타일을 좁히지 않는다
  const minWidthPx = TILE_MIN_WIDTH_PX * Math.max(1, textScale)
  return Math.max(MIN_WIDE_COLUMNS, Math.floor((tileAreaWidthPx(layout) + TILE_GAP_PX) / (minWidthPx + TILE_GAP_PX)))
}

export interface TileGroupPlacement {
  /** 묶음의 차례 */
  index: number
  /** 묶음 안 한 줄의 타일 수 */
  columns: number
  /** 묶음의 폭. 줄의 마지막 묶음은 남은 폭을 모두 써서 `null` 이다 */
  widthPx: number | null
}

/**
 * 묶음을 줄에 나눠 놓은 것. 차례는 바꾸지 않는다.
 *
 * 태블릿은 앞 묶음의 오른쪽 남은 칸에 놓아도 판이 높아지지 않으면 거기에, 높아지면 아래 줄에 놓는다. 폰 배치는 줄마다 하나다.
 *
 * @param counts 묶음마다의 타일 수
 * @param textScale 타일 글자에 곱하는 배수(`useTextScale(TILE_TEXT_MAX_SCALE)`)
 */
export function placeTileGroups(counts: readonly number[], layout: ScreenLayout, textScale: number): TileGroupPlacement[][] {
  const columns = tileColumns(layout, textScale)
  const tileWidthPx = (tileAreaWidthPx(layout) - TILE_GAP_PX * (columns - 1)) / columns
  const rows: { index: number; columns: number }[][] = []
  let freeColumns = 0
  let rowLines = 0
  counts.forEach((count, index) => {
    const linesBelow = Math.ceil(count / columns)
    const linesBeside = freeColumns === 0 ? Infinity : Math.max(rowLines, Math.ceil(count / freeColumns))
    const beside = isTabletLayout(layout) && linesBeside <= rowLines + linesBelow
    const used = Math.min(count, beside ? freeColumns : columns)
    if (beside) rows[rows.length - 1].push({ index, columns: used })
    else rows.push([{ index, columns: used }])
    freeColumns = (beside ? freeColumns : columns) - used
    rowLines = beside ? linesBeside : linesBelow
  })
  return rows.map((row) => {
    const before = row.slice(0, -1)
    const last = row[row.length - 1]
    return [
      ...before.map((group) => ({ ...group, widthPx: tileWidthPx * group.columns + TILE_GAP_PX * (group.columns - 1) })),
      { index: last.index, columns: columns - before.reduce((sum, group) => sum + group.columns, 0), widthPx: null },
    ]
  })
}

/** 컨텐츠 관리가 한 줄에 놓는 카드 수. 폰은 하나다 */
export function manageCardColumns(layout: Pick<ScreenLayout, 'kind'>): number {
  if (layout.kind === 'wide') return 3
  return layout.kind === 'mid' ? 2 : 1
}

/** 가로 태블릿의 보스 관리에서 왼쪽에 서는 캐릭터 목록의 폭 */
export const MANAGE_CHARACTER_LIST_WIDTH_PX = 360
