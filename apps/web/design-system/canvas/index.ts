/**
 * 화면 캔버스의 웹 페이지 목록과, 웹 캔버스 화면이 끼우는 부품. 페이지는 페이지 표(`pages.json`)의 차례이고 정의가 있는 페이지만 든다
 */
import { createElement } from 'react'

import type { Board as BoardDefinition, CanvasPage } from './layout'
import { Board } from './Board'
import { page as cashbook } from './cashbook'
import { page as profit } from './boss-profit'
import { page as boss } from './boss-scheduler'
import { page as content } from './content-scheduler'
import { page as entry } from './entry'
import { page as landing } from './landing'
import { page as modal } from './modal'
import { page as notFound } from './not-found'
import { page as settings } from './settings'
import { page as utility } from './utility'
import { page as party } from './party-appointments'
import { page as inventory } from './inventory'
import { page as stats } from './stats'
import { page as today } from './today'
import { page as trades } from './trade-history'
import { page as tutorial } from './tutorial'

/** 캔버스에 그리는 웹 페이지. 페이지 정의를 더하면 여기에 페이지 표의 차례로 더한다 */
export const PAGES: readonly CanvasPage[] = [landing, entry, today, party, content, boss, profit, cashbook, trades, stats, inventory, settings, utility, notFound, tutorial, modal]

const BOARDS = new Map<string, BoardDefinition>(PAGES.flatMap((page) => page.rows.flat()).map((board) => [board.id, board]))

/**
 * 웹 캔버스 화면 하나. 캔버스 화면 파일이 `board` 에 캔버스 화면 id 를 적어 끼운다
 * @example <x-import component-from-global-scope="MapleWebScreens.CanvasBoard" board="web-today-page"></x-import>
 */
export function CanvasBoard({ board }: { readonly board: string }): React.JSX.Element {
  const definition = BOARDS.get(board)
  if (definition === undefined) throw new Error(`캔버스 화면이 없다: ${board}`)
  return createElement(Board, { board: definition })
}
