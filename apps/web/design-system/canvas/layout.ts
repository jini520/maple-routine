/**
 * 화면 캔버스의 웹 캔버스 화면(아트보드) 정의와 그 크기 계산. 캔버스 화면 하나는 Figma 웹 페이지의 섹션 하나이거나 같은 종류의 섹션을 묶은
 * 것이고, 빌드 스크립트와 브라우저가 같은 계산으로 자리를 잡는다. 둘이 다르게 재면 캔버스 색인에 적은 크기와 그린 크기가 어긋나 아래가
 * 잘린다
 */
import type { ReactNode } from 'react'

import type { FrameKind } from '../../src/frame/frame-boot'
import type { WebTheme } from '../../src/theme/theme-boot'

/** 넓음을 뺀 틀의 폭 구간 */
type NarrowFrame = Exclude<FrameKind, 'wide'>

/** 줄 하나에 그리는 장면. 크기는 칸 안에 그릴 그림의 크기다 */
export interface Scene {
  /** 줄 머리. Figma 프레임 위의 설명 글이다 */
  readonly name: string
  readonly width: number
  readonly height: number
  /** 그 열의 테마로 그린 장면. 상단 바의 다크 모드 단추처럼 테마를 그리는 부품에 넘긴다 */
  readonly render: (theme: WebTheme) => ReactNode
  /** 누르거나 초점을 준 뒤에야 서는 게임 그림의 주소. 정적 HTML 에 없어 빌드가 이 목록에서 함께 모은다 */
  readonly images?: readonly string[]
  /** 틀의 폭 구간. 없으면 넓음이다 */
  readonly frame?: FrameKind
}

/**
 * 열이 테마이고 줄이 장면인 캔버스 화면. Figma 웹 페이지의 페이지 섹션(Light · Dark)과 위젯 섹션(Light 하나에 변형을 세로로)이다. 열 머리에
 * 테마 이름을, 줄 머리에 장면 이름을 단다
 */
export interface Board {
  /** 캔버스 화면 파일 이름에 쓰는 ASCII 이름. `web-` 로 시작한다 */
  readonly id: string
  /** Figma 섹션 이름 */
  readonly title: string
  readonly themes: readonly WebTheme[]
  readonly items: readonly Scene[]
}

/** Figma 웹 화면 페이지 하나. `rows` 는 캔버스 화면을 놓는 줄이다 */
export interface CanvasPage {
  /** Figma 페이지 이름(`Web/today`) */
  readonly name: string
  readonly rows: readonly (readonly Board[])[]
  /** 창 목록 `Web/Modal` 의 그 페이지 섹션에 놓는 창만 그린 칸. Figma 창 목록의 차례다 */
  readonly modals?: readonly Scene[]
}

/** 캔버스가 받는 캔버스 화면의 가장 큰 세로 */
export const BOARD_LIMIT = 8000

/** 캔버스 화면의 둘레 여백 */
export const BOARD_PADDING = 40
/** 칸 사이 */
export const BOARD_GAP = 40
/** 칸 위 이름 줄의 높이 */
export const LABEL_HEIGHT = 28

/** 웹 페이지 한 장의 폭. Figma 웹 페이지 프레임의 폭이다 */
export const PAGE_WIDTH = 1440

/** 창 · 팝오버 장면을 자르는 화면 한 장의 높이. 1440 폭 노트북 창 하나이고, 웹 화면 CSS 가 `dvh` 를 이 높이로 센다 */
export const VIEWPORT_HEIGHT = 1006

/** 좁음 · 중간 폭 장면의 화면 한 장. 아이폰 14 와 아이패드 에어 세로의 CSS 크기다 */
export const FRAME_SCREENS: Readonly<Record<NarrowFrame, { readonly width: number; readonly height: number }>> = {
  phone: { width: 390, height: 844 },
  mid: { width: 820, height: 1180 },
}

/**
 * 좁음 · 중간 폭의 장면. 높이를 안 주면 화면 한 장으로 자른다
 * @example narrowScene('phone', '이번 주', (theme) => <StatsPage theme={theme} view={WEEKLY} />, { height: 2587 })
 */
export function narrowScene(frame: NarrowFrame, name: string, render: Scene['render'], size: Partial<Pick<Scene, 'width' | 'height' | 'images'>> = {}): Scene {
  return { name, ...FRAME_SCREENS[frame], frame, render, ...size }
}

/** 열 머리의 테마 이름. Figma 프레임 이름의 것이다 */
export const THEME_LABELS: Readonly<Record<WebTheme, string>> = { light: 'Light', dark: 'Dark' }

/** 캔버스 화면 안의 칸 하나. 자리는 이름 줄의 왼쪽 위이고, 그림은 그 아래 `LABEL_HEIGHT` 에서 시작한다. 높이는 그림의 높이다 */
export interface Cell {
  readonly key: string
  readonly label: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly theme: WebTheme
  readonly frame?: FrameKind
  readonly render: () => ReactNode
}

/** 칸에 딸리지 않은 이름 줄. 열 머리(테마 이름)다 */
export interface Caption {
  readonly text: string
  readonly x: number
  readonly y: number
}

export interface BoardLayout {
  readonly width: number
  readonly height: number
  readonly cells: readonly Cell[]
  readonly captions: readonly Caption[]
}

/**
 * 이름 줄(13px) 글의 폭 어림. 한글은 글자 크기만큼, 영문 · 숫자 · 기호는 그보다 좁게 넉넉히 잡는다. 그림보다 이름이 긴 칸은 이 폭만큼
 * 자리를 잡아야 이름 줄이 옆 칸 이름과 겹치지 않는다
 */
function labelWidth(label: string): number {
  return [...label].reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 8 : 13), 0)
}

/**
 * 캔버스 화면의 크기와 칸마다의 자리. 열 머리 아래로 장면을 한 줄에 하나씩 내린다. 줄 머리는 첫 열 칸의 이름 줄이고, 나머지 열은 이름 줄을
 * 비운다
 * @example const { width, height, cells } = boardLayout(board)
 */
export function boardLayout(board: Board): BoardLayout {
  const column = Math.max(...board.items.map((item) => Math.max(item.width, labelWidth(item.name)))) + BOARD_GAP
  const captions = board.themes.map((theme, index) => ({ text: THEME_LABELS[theme], x: BOARD_PADDING + index * column, y: BOARD_PADDING }))
  const cells: Cell[] = []
  let y = BOARD_PADDING + LABEL_HEIGHT + BOARD_GAP
  for (const item of board.items) {
    board.themes.forEach((theme, index) => {
      cells.push({
        key: `${theme}-${item.name}`,
        label: index === 0 ? item.name : '',
        x: BOARD_PADDING + index * column,
        y,
        width: item.width,
        height: item.height,
        theme,
        frame: item.frame,
        render: () => item.render(theme),
      })
    })
    y += LABEL_HEIGHT + item.height + BOARD_GAP
  }
  return { width: BOARD_PADDING * 2 + board.themes.length * column - BOARD_GAP, height: y - BOARD_GAP + BOARD_PADDING, cells, captions }
}
