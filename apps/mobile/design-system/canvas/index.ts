/**
 * 화면 캔버스의 페이지 목록과, 캔버스 화면이 끼우는 부품. 페이지는 페이지 표(`pages.json`)의 차례이고 정의가 있는 페이지만 든다
 */
import { createElement } from 'react'

import type { Board as BoardDefinition, CanvasPage } from './layout'
import { Board } from './Board'
import { page as bossProfit } from './boss-profit'
import { page as bossScheduler } from './boss-scheduler'
import { page as cashbook } from './cashbook'
import { page as contentScheduler } from './content-scheduler'
import { page as entry } from './entry'
import { page as inventory } from './inventory'
import { page as modal } from './modal'
import { page as partyAppointments } from './party-appointments'
import { page as settings } from './settings'
import { page as stats } from './stats'
import { page as tablet } from './tablet'
import { page as today } from './today'
import { page as tutorial } from './tutorial'
import { page as utility } from './utility'

/** 캔버스에 그리는 페이지. 페이지 정의를 더하면 여기에 페이지 표의 차례로 더한다 */
export const PAGES: readonly CanvasPage[] = [today, partyAppointments, contentScheduler, bossScheduler, bossProfit, cashbook, stats, inventory, utility, settings, entry, tutorial, modal, tablet]

const BOARDS = new Map<string, BoardDefinition>(PAGES.flatMap((page) => page.rows.flat()).map((board) => [board.id, board]))

/**
 * 캔버스 화면 하나. 캔버스 화면 파일이 `board` 에 캔버스 화면 id 를 적어 끼운다
 * @example <x-import component-from-global-scope="MapleAppScreens.CanvasBoard" board="today-screen"></x-import>
 */
export function CanvasBoard({ board }: { readonly board: string }): React.JSX.Element {
  const definition = BOARDS.get(board)
  if (definition === undefined) throw new Error(`캔버스 화면이 없다: ${board}`)
  return createElement(Board, { board: definition })
}
