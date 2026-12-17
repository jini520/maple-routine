/**
 * 화면 캔버스의 `App/Modal` 페이지. 앱에 뜨는 창 · 시트를 화면 묶음마다 모은 목록이고, 섹션 하나가 Figma 섹션 하나다. 열이 테마 여섯이고
 * 줄이 창이다.
 *
 * 칸은 다시 적지 않고 각 페이지 정의가 내보낸 창 칸(`MODAL_ITEMS`)을 놓는다. 다시 적으면 화면 페이지를 고칠 때 목록만 옛 값으로 남는다
 */
import type { ThemeName } from '../../src/types/theme'
import { MODAL_ITEMS as BOSS_PROFIT } from './boss-profit'
import { MODAL_ITEMS as BOSS_SCHEDULER } from './boss-scheduler'
import { MODAL_ITEMS as CASHBOOK } from './cashbook'
import { MODAL_ITEMS as CONTENT_SCHEDULER } from './content-scheduler'
import { MODAL_ITEMS as ENTRY } from './entry'
import { MODAL_ITEMS as INVENTORY } from './inventory'
import { BOARD_LIMIT, boardLayout, type CanvasPage, type LayersBoard, type PartItem } from './layout'
import { MODAL_ITEMS as PARTY_APPOINTMENTS } from './party-appointments'
import { MODAL_ITEMS as SETTINGS } from './settings'
import { MODAL_ITEMS as STATS } from './stats'
import { MODAL_ITEMS as TODAY } from './today'
import { MODAL_ITEMS as UTILITY } from './utility'

/** 열의 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']

interface Section {
  /** 캔버스 화면 파일 이름에 쓰는 ASCII 이름 */
  readonly id: string
  /** Figma 섹션 이름 */
  readonly title: string
  readonly items: readonly PartItem[]
}

/** Figma 섹션의 차례다 */
const SECTIONS: readonly Section[] = [
  { id: 'entry', title: '진입 · 인증', items: ENTRY },
  { id: 'today', title: 'today', items: TODAY },
  { id: 'party-appointments', title: '파티 스케줄', items: PARTY_APPOINTMENTS },
  { id: 'content-scheduler', title: '컨텐츠 스케줄러', items: CONTENT_SCHEDULER },
  { id: 'boss-scheduler', title: '보스 스케줄러', items: BOSS_SCHEDULER },
  { id: 'boss-profit', title: '보스 수입', items: BOSS_PROFIT },
  { id: 'cashbook', title: '가계부 · 거래 내역', items: CASHBOOK },
  { id: 'stats', title: '통계', items: STATS },
  { id: 'inventory', title: '인벤토리', items: INVENTORY },
  { id: 'utility', title: '유틸리티', items: UTILITY },
  { id: 'settings', title: '더보기', items: SETTINGS },
]

/** 줄을 놓은 캔버스 화면의 높이 */
function heightOf(items: readonly PartItem[]): number {
  return boardLayout({ kind: 'layers', id: 'measure', title: '', themes: ALL_THEMES, items }).height
}

/** 섹션 하나의 캔버스 화면. 세로 한도를 넘으면 줄을 앞에서부터 채워 캔버스 화면 여럿으로 나누고, 이름 끝에 차례를 붙인다 */
function sectionBoards(section: Section): LayersBoard[] {
  const chunks: PartItem[][] = []
  for (const item of section.items) {
    const last = chunks.at(-1)
    if (last !== undefined && heightOf([...last, item]) <= BOARD_LIMIT) last.push(item)
    else chunks.push([item])
  }
  if (chunks.length === 1) return [{ kind: 'layers', id: `modal-${section.id}`, title: section.title, themes: ALL_THEMES, items: chunks[0] }]
  return chunks.map((items, index) => ({
    kind: 'layers',
    id: `modal-${section.id}-${index + 1}`,
    title: `${section.title} (${index + 1}/${chunks.length})`,
    themes: ALL_THEMES,
    items,
  }))
}

export const page: CanvasPage = {
  name: 'App/Modal',
  rows: [SECTIONS.flatMap(sectionBoards)],
}
