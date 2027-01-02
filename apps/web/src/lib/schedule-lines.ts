/** 판 하나의 내용. `groups` 는 묶음마다의 타일 수이고, 묶음 없이 안내나 머리만 선 판은 비어 있다 */
export interface ScheduleBoard {
  readonly groups: readonly number[]
  /** 묶음마다 다른 줄인지. 보스 스케줄러가 그렇다 */
  readonly stacked: boolean
}

/** 판 목록의 한 줄 */
export interface ScheduleLine {
  /** 이 줄의 첫 판이 목록에서 몇 번째인지 */
  readonly from: number
  /** 자리마다의 타일 칸 수 */
  readonly columns: readonly number[]
  readonly tileWidth: number
  /** 마지막 자리에 위아래로 쌓은 판의 수. 쌓지 않으면 1 이다 */
  readonly stack: number
}

/** 판 사이. 같은 줄의 자리 사이와 위아래가 같다 */
export const BOARD_GAP = 16
/** 타일 사이 */
export const TILE_GAP = 8
/** 판 안쪽 여백 16 둘 */
export const BOARD_PADDING = 32

/** 타일이 줄어드는 바닥. 이보다 좁으면 말줄임표로 잘리는 보스 이름이 는다 */
const TILE_MIN = 128
const TILE_HEIGHT = 74
/** 판 안쪽 여백과 머리 줄 44, 머리와 묶음 사이 12 */
const BOARD_HEAD_HEIGHT = BOARD_PADDING + 56
/** 묶음 제목 줄 17 과 그 아래 타일까지의 사이 6 */
const GROUP_HEADER_HEIGHT = 23
const GROUP_GAP_X = 20
const GROUP_GAP_Y = 12
/** 안내 한 칸. 설명이 한 줄일 때다 */
const NOTICE_HEIGHT = 72
/** 타일이 한 줄에 다 드는 판의 높이 */
const ONE_ROW_HEIGHT = BOARD_HEAD_HEIGHT + GROUP_HEADER_HEIGHT + TILE_HEIGHT
/** 한 칸이면 머리와 관리 버튼이 한 줄에 들어가지 않고, 두 칸이면 안내의 설명이 두 줄이 된다 */
const MIN_COLUMNS = 2
const MIN_NOTICE_COLUMNS = 3

const tilesWidth = (columns: number, tileWidth: number) => columns * tileWidth + (columns - 1) * TILE_GAP
const tileCountOf = (board: ScheduleBoard) => board.groups.reduce((total, count) => total + count, 0)
const minColumnsOf = (board: ScheduleBoard) => (board.groups.length === 0 ? MIN_NOTICE_COLUMNS : MIN_COLUMNS)

/**
 * 타일 칸 수로 정한 판의 폭.
 *
 * @example boardWidthOf(4, 134) // 592
 */
export function boardWidthOf(columns: number, tileWidth: number): number {
  return tilesWidth(columns, tileWidth) + BOARD_PADDING
}

/**
 * 판의 높이. 묶음은 왼쪽부터 놓고 남은 폭에 들지 않으면 다음 줄로 내린다. 줄 나누기를 견주는 값이라 화면에 그대로 쓰지 않는다.
 *
 * @example boardHeightOf({ groups: [6], stacked: false }, 4, 134) // 267
 */
export function boardHeightOf({ groups, stacked }: ScheduleBoard, columns: number, tileWidth: number): number {
  if (groups.length === 0) return BOARD_HEAD_HEIGHT + NOTICE_HEIGHT
  const space = tilesWidth(columns, tileWidth)
  /** 묶음 줄마다의 타일 행 수 */
  const rows: number[] = []
  let used = 0
  for (const count of groups) {
    const width = tilesWidth(Math.min(count, columns), tileWidth)
    const groupRows = Math.ceil(count / columns)
    if (!stacked && rows.length > 0 && used + GROUP_GAP_X + width <= space) {
      rows[rows.length - 1] = Math.max(rows[rows.length - 1], groupRows)
      used += GROUP_GAP_X + width
    } else {
      rows.push(groupRows)
      used = width
    }
  }
  const groupLines = rows.reduce((total, count) => total + GROUP_HEADER_HEIGHT + count * TILE_HEIGHT + (count - 1) * TILE_GAP, 0)
  return BOARD_HEAD_HEIGHT + groupLines + GROUP_GAP_Y * (rows.length - 1)
}

/** 한 줄의 높이. 마지막 자리에 쌓은 판은 더한다 */
function lineHeightOf(boards: readonly ScheduleBoard[], { from, columns, tileWidth, stack }: ScheduleLine): number {
  const last = columns.length - 1
  const heights = columns.map((count, place) =>
    boards
      .slice(from + place, from + place + (place === last ? stack : 1))
      .reduce((total, board) => total + BOARD_GAP + boardHeightOf(board, count, tileWidth), -BOARD_GAP),
  )
  return Math.max(...heights)
}

/** 판 목록 전체의 높이 */
export function linesHeightOf(boards: readonly ScheduleBoard[], lines: readonly ScheduleLine[]): number {
  return lines.reduce((total, line) => total + BOARD_GAP + lineHeightOf(boards, line), -BOARD_GAP)
}

/** 한 줄에 자리가 `places` 개일 때 나눠 가질 타일 칸 수와 타일 폭 */
function tracksOf(width: number, places: number): { readonly total: number; readonly tileWidth: number } {
  const space = width - BOARD_GAP * (places - 1) - BOARD_PADDING * places
  const total = Math.floor((space + TILE_GAP * places) / (TILE_MIN + TILE_GAP))
  return { total, tileWidth: (space - TILE_GAP * (total - places)) / total }
}

/** `from` 부터 `end` 앞까지의 판으로 만들 수 있는 줄 */
function candidatesOf(boards: readonly ScheduleBoard[], from: number, end: number, width: number): ScheduleLine[] {
  const members = boards.slice(from, end)
  const [first, ...rest] = members
  if (rest.length === 0) {
    const { total, tileWidth } = tracksOf(width, 1)
    return [{ from, columns: [total], tileWidth, stack: 1 }]
  }
  const lines: ScheduleLine[] = []
  // 작은 판이 하나만 서면 그 아래가 비므로, 왼쪽 판보다 타일이 적은 판만 이어 쌓는다.
  if (rest.length === 1 || rest.every((board) => tileCountOf(board) < tileCountOf(first))) {
    const { total, tileWidth } = tracksOf(width, 2)
    const restMin = Math.max(...rest.map(minColumnsOf))
    for (let left = minColumnsOf(first); left <= total - restMin; left++) lines.push({ from, columns: [left, total - left], tileWidth, stack: rest.length })
  }
  if (members.length === 3) {
    const { total, tileWidth } = tracksOf(width, 3)
    for (let left = minColumnsOf(first); left < total; left++) {
      for (let middle = minColumnsOf(rest[0]); middle <= total - left - minColumnsOf(rest[1]); middle++) {
        const line = { from, columns: [left, middle, total - left - middle], tileWidth, stack: 1 }
        // 줄을 바꾸는 판까지 셋씩 세우면 타일 수가 같은 판끼리도 폭이 갈리고 좁은 판만 길어진다.
        if (lineHeightOf(boards, line) <= ONE_ROW_HEIGHT) lines.push(line)
      }
    }
  }
  return lines
}

/** 자리마다의 칸 수가 고르지 않은 정도. 0 이면 모두 같다 */
function unevennessOf({ columns }: ScheduleLine): number {
  const mean = columns.reduce((total, count) => total + count, 0) / columns.length
  return columns.reduce((total, count) => total + (count - mean) ** 2, 0)
}

/**
 * 넓은 폭의 판 목록을 줄로 나눈다. 판의 차례는 바꾸지 않고 어디서 줄을 바꿀지와 판의 폭만 정한다. 목록이 가장 낮아지는 것을 고르고,
 * 높이가 같으면 폭이 더 고른 것이다.
 *
 * @param boards 받은 차례대로의 판
 * @param width 판 목록의 폭
 * @example scheduleLinesOf([{ groups: [6], stacked: false }, { groups: [1], stacked: false }], 1200) // [{ from: 0, columns: [6, 2], tileWidth: 134, stack: 1 }]
 */
export function scheduleLinesOf(boards: readonly ScheduleBoard[], width: number): readonly ScheduleLine[] {
  interface Plan {
    readonly height: number
    readonly unevenness: number
    readonly lines: readonly ScheduleLine[]
  }
  /** 앞에서부터 센 판의 수마다 가장 나은 나누기 */
  const plans: Plan[] = [{ height: 0, unevenness: 0, lines: [] }]
  for (let end = 1; end <= boards.length; end++) {
    let best: Plan | null = null
    for (let from = end - 1; from >= 0; from--) {
      for (const line of candidatesOf(boards, from, end, width)) {
        const height = plans[from].height + BOARD_GAP + lineHeightOf(boards, line)
        const unevenness = plans[from].unevenness + unevennessOf(line)
        if (best === null || height < best.height || (height === best.height && unevenness < best.unevenness)) {
          best = { height, unevenness, lines: [...plans[from].lines, line] }
        }
      }
    }
    if (best !== null) plans.push(best)
  }
  return plans[boards.length].lines
}
