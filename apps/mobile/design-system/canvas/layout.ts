/**
 * 화면 캔버스의 캔버스 화면(아트보드) 정의와 그 크기 계산. 캔버스 화면 하나는 Figma 섹션 하나이고, 빌드 스크립트와 브라우저가 같은
 * 계산으로 자리를 잡는다. 둘이 다르게 재면 캔버스 색인에 적은 크기와 그린 크기가 어긋나 아래가 잘린다
 */
import type { ReactNode } from 'react'

import type { ThemeName } from '../../src/types/theme'
import { DESIGN_SCREEN_LAYOUT } from '../device'

/** 기기 화면 한 장의 장면. 이름은 Figma 프레임 이름에서 테마를 뺀 것이다 */
export interface Scene {
  readonly name: string
  readonly render: () => ReactNode
}

/** 줄이 테마이고 열이 장면인 캔버스 화면. Figma 의 `<화면> · 화면` · `상태` · `모달` 섹션이다 */
export interface ScreensBoard {
  readonly kind: 'screens'
  /** 캔버스 화면 파일 이름에 쓰는 ASCII 이름 */
  readonly id: string
  /** Figma 섹션 이름 */
  readonly title: string
  readonly themes: readonly ThemeName[]
  readonly scenes: readonly Scene[]
}

/** 부품 하나의 칸. 크기는 칸 안에 그릴 그림의 크기다 */
export interface PartItem {
  readonly name: string
  readonly width: number
  readonly height: number
  /** 칸의 테마. 없으면 부품 섹션의 테마다. Figma 가 다크 변형(`mode=dark`)을 따로 그린 부품에 쓴다 */
  readonly theme?: ThemeName
  readonly render: () => ReactNode
}

/** 부품을 왼쪽부터 늘어놓고 폭을 넘으면 다음 줄로 내리는 캔버스 화면. Figma 의 `<화면> · 부품` 섹션이고 칸은 머쉬맘으로 그린다 */
export interface PartsBoard {
  readonly kind: 'parts'
  readonly id: string
  readonly title: string
  /** 캔버스 화면의 폭. 칸이 이 폭을 넘으면 다음 줄로 내린다 */
  readonly width: number
  readonly items: readonly PartItem[]
}

export type Board = ScreensBoard | PartsBoard

/** Figma 화면 페이지 하나. `rows` 는 캔버스 화면을 놓는 줄이다. Figma 처럼 부품을 윗줄에, 화면 · 상태 · 모달을 아랫줄에 둔다 */
export interface CanvasPage {
  /** Figma 페이지 이름(`App/today`) */
  readonly name: string
  readonly rows: readonly (readonly Board[])[]
}

/** 캔버스 화면의 둘레 여백 */
export const BOARD_PADDING = 40
/** 칸 사이 */
export const BOARD_GAP = 40
/** 칸 위 이름 줄의 높이 */
export const LABEL_HEIGHT = 28
/** 캔버스가 받는 캔버스 화면의 가장 큰 가로 · 세로 */
export const BOARD_LIMIT = 8000

/** 기기 화면 한 장. Figma 앱 화면의 기기 프레임이다 */
export const SCREEN_SIZE = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: DESIGN_SCREEN_LAYOUT.windowHeightPx } as const

/** 캔버스 화면 안의 칸 하나. 자리는 이름 줄의 왼쪽 위이고, 그림은 그 아래 `LABEL_HEIGHT` 에서 시작한다. 높이는 그림의 높이다 */
export interface Cell {
  readonly key: string
  readonly label: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly theme: ThemeName
  readonly render: () => ReactNode
}

export interface BoardLayout {
  readonly width: number
  readonly height: number
  readonly cells: readonly Cell[]
}

/** 부품 섹션의 테마. Figma 의 부품 섹션이 머쉬맘 하나로 그려져 있다 */
const PARTS_THEME: ThemeName = '머쉬맘'

/**
 * 이름 줄(13px) 글의 폭 어림. 한글은 글자 크기만큼, 영문 · 숫자 · 기호는 그보다 좁게 넉넉히 잡는다. 그림보다 이름이 긴 칸은 이 폭만큼
 * 자리를 잡아야 이름 줄이 옆 칸 이름과 겹치지 않는다
 */
function labelWidth(label: string): number {
  return [...label].reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 8 : 13), 0)
}

function screensLayout(board: ScreensBoard): BoardLayout {
  const stride = { x: SCREEN_SIZE.width + BOARD_GAP, y: LABEL_HEIGHT + SCREEN_SIZE.height + BOARD_GAP }
  const cells = board.themes.flatMap((theme, row) =>
    board.scenes.map((scene, column) => ({
      key: `${theme}-${scene.name}`,
      label: `${theme} · ${scene.name}`,
      x: BOARD_PADDING + column * stride.x,
      y: BOARD_PADDING + row * stride.y,
      width: SCREEN_SIZE.width,
      height: SCREEN_SIZE.height,
      theme,
      render: scene.render,
    })),
  )
  return {
    width: BOARD_PADDING * 2 + board.scenes.length * stride.x - BOARD_GAP,
    height: BOARD_PADDING * 2 + board.themes.length * stride.y - BOARD_GAP,
    cells,
  }
}

function partsLayout(board: PartsBoard): BoardLayout {
  const right = board.width - BOARD_PADDING
  const cells: Cell[] = []
  let x = BOARD_PADDING
  let y = BOARD_PADDING
  let shelf = 0
  for (const item of board.items) {
    const room = Math.max(item.width, labelWidth(item.name))
    if (x > BOARD_PADDING && x + room > right) {
      x = BOARD_PADDING
      y += shelf + BOARD_GAP
      shelf = 0
    }
    cells.push({ key: item.name, label: item.name, x, y, width: item.width, height: item.height, theme: item.theme ?? PARTS_THEME, render: item.render })
    x += room + BOARD_GAP
    shelf = Math.max(shelf, LABEL_HEIGHT + item.height)
  }
  return { width: board.width, height: y + shelf + BOARD_PADDING, cells }
}

/**
 * 캔버스 화면의 크기와 칸마다의 자리
 * @example const { width, height, cells } = boardLayout(board)
 */
export function boardLayout(board: Board): BoardLayout {
  return board.kind === 'screens' ? screensLayout(board) : partsLayout(board)
}
