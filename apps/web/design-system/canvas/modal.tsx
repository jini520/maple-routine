/**
 * 화면 캔버스의 `Web/Modal` 페이지. 웹에 뜨는 창을 화면 묶음마다 모은 목록이고, 섹션 하나가 Figma 섹션 하나다. 열이 라이트 · 다크이고
 * 줄이 창이다.
 *
 * 칸은 다시 적지 않고 각 페이지 정의가 내보낸 창 칸(`modals`)을 놓는다. 다시 적으면 화면 페이지를 고칠 때 목록만 옛 값으로 남는다
 */
import type { WebTheme } from '../../src/theme/theme-boot'
import { page as profit } from './boss-profit'
import { page as boss } from './boss-scheduler'
import { page as cashbook } from './cashbook'
import { page as content } from './content-scheduler'
import { page as entry } from './entry'
import { page as inventory } from './inventory'
import { BOARD_LIMIT, boardLayout, type Board, type CanvasPage, type Scene } from './layout'
import { page as party } from './party-appointments'
import { page as settings } from './settings'
import { page as stats } from './stats'
import { page as today } from './today'
import { page as trades } from './trade-history'
import { page as utility } from './utility'

const BOTH: readonly WebTheme[] = ['light', 'dark']

interface Section {
  /** 캔버스 화면 파일 이름에 쓰는 ASCII 이름 */
  readonly id: string
  /** Figma 섹션 이름 */
  readonly title: string
  /** 창 칸을 내보낸 페이지 */
  readonly page: CanvasPage
}

/** Figma 섹션의 차례다 */
const SECTIONS: readonly Section[] = [
  { id: 'entry', title: '진입', page: entry },
  { id: 'today', title: 'today', page: today },
  { id: 'party', title: '파티 스케줄', page: party },
  { id: 'content', title: '컨텐츠 스케줄러', page: content },
  { id: 'boss', title: '보스 스케줄러', page: boss },
  { id: 'profit', title: '보스 수입', page: profit },
  { id: 'cashbook', title: '가계부', page: cashbook },
  { id: 'trades', title: '거래 내역', page: trades },
  { id: 'stats', title: '통계', page: stats },
  { id: 'inventory', title: '인벤토리', page: inventory },
  { id: 'settings', title: '더보기', page: settings },
  { id: 'utility', title: '유틸리티', page: utility },
]

/** 줄을 놓은 캔버스 화면의 높이 */
function heightOf(items: readonly Scene[]): number {
  return boardLayout({ id: 'measure', title: '', themes: BOTH, items }).height
}

/** 섹션 하나의 캔버스 화면. 세로 한도를 넘으면 줄을 앞에서부터 채워 캔버스 화면 여럿으로 나누고, 이름 끝에 차례를 붙인다 */
function sectionBoards(section: Section): Board[] {
  const chunks: Scene[][] = []
  for (const item of section.page.modals ?? []) {
    const last = chunks.at(-1)
    if (last !== undefined && heightOf([...last, item]) <= BOARD_LIMIT) last.push(item)
    else chunks.push([item])
  }
  if (chunks.length === 1) return [{ id: `web-modal-${section.id}`, title: section.title, themes: BOTH, items: chunks[0] ?? [] }]
  return chunks.map((items, index) => ({
    id: `web-modal-${section.id}-${index + 1}`,
    title: `${section.title} (${index + 1}/${chunks.length})`,
    themes: BOTH,
    items,
  }))
}

export const page: CanvasPage = {
  name: 'Web/Modal',
  rows: [SECTIONS.flatMap(sectionBoards)],
}
