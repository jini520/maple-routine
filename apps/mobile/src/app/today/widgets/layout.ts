/**
 * today 위젯의 배치. 폰은 손으로 적은 좌표 표, 태블릿은 줄의 표(`TABLET_LAYOUT`)다. 아래 그림은 폰의 기본 배치다.
 *
 * ```
 * 0  4칸  대표 캐릭터
 * 1  4칸  빠른 이동
 * 2  4칸  MASPI
 * 3  2칸  초기화 카운트다운        2칸  주간 결정석 판매 한도
 * 4  4칸  다음 파티 스케줄(보여 줄 회차가 없으면 숨는다)
 * 5  4칸  계정 및 메이플 ID 공유 컨텐츠
 * 6  4칸  캐릭터별 남은 스케줄
 * 7  4칸  이번 주 수익
 * 8  2칸  이번 주 최고가 아이템    2칸  가격 미입력
 * ```
 *
 * 읽는 순서가 배열의 근거다. 정체 → 마감·상한 → 한 번만 하면 되는 것 → 캐릭터별 할 일 → 결과 →
 * 결과의 디테일. 공유가 남은 스케줄 위인 것은 먼저 치우면 아래 목록이 줄어드는 관계라서다.
 * 빠른 이동은 읽는 것이 아니라 누르는 것이라 이 순서 밖이고, 앱을 켜자마자 스크롤 없이 누르도록 정체 바로 아래다.
 * MASPI 는 높이 44 의 한 줄이라 아래 위젯을 크게 밀어내지 않아 빠른 이동 바로 아래다(사용자 지정).
 *
 * 이 배열은 코드 상수다. 저장 스키마도 마이그레이션도 만들지 않는다.
 */

import type { WidgetPlacement } from '@maple-routine/core/lib/today/widget-layout'
import type { ScreenLayout } from '../../../lib/resolve-screen-layout'
import type { WidgetId } from './types'

/** `WidgetPlacement` 의 `id` 를 레지스트리에 있는 것으로 좁힌다. 오타가 타입에서 걸린다. */
export type TilePlacement = Omit<WidgetPlacement, 'id'> & { id: WidgetId }

export const TILE_LAYOUT: readonly TilePlacement[] = [
  { id: 'representative-character', col: 0, row: 0, w: 4 },
  { id: 'quick-links', col: 0, row: 1, w: 4 },
  { id: 'maspi', col: 0, row: 2, w: 4 },
  { id: 'reset-countdown', col: 0, row: 3, w: 2 },
  { id: 'crystal-limit', col: 2, row: 3, w: 2 },
  { id: 'next-party-schedule', col: 0, row: 4, w: 4 },
  { id: 'shared-contents', col: 0, row: 5, w: 4 },
  { id: 'remaining-schedule', col: 0, row: 6, w: 4 },
  { id: 'weekly-income', col: 0, row: 7, w: 4 },
  { id: 'top-valuable-item', col: 0, row: 8, w: 2 },
  { id: 'unpriced-drops', col: 2, row: 8, w: 2 },
]

/**
 * 메이플 ID 가 둘 이상일 때의 배치. 결정석 위젯을 4칸으로 넓히고 초기화 카운트다운도 4칸으로 그 위에 둔다.
 *
 * 결정석 위젯만 넓히면 카운트다운이 그 줄에 혼자 남는다(사용자 지정). 두 위젯의 순서는 기본 배치와 같고, 그 아래는 한 줄씩 내려간다.
 */
export const WIDE_CRYSTAL_LAYOUT: readonly TilePlacement[] = TILE_LAYOUT.map((placement) => {
  if (placement.id === 'reset-countdown') return { ...placement, w: 4 }
  if (placement.id === 'crystal-limit') return { ...placement, col: 0, row: 4, w: 4 }
  return placement.row >= 4 ? { ...placement, row: placement.row + 1 } : placement
})

/** 태블릿에서 타일 사이. 가로 · 세로가 같다 */
export const TABLET_GAP_PX = 16

/** 태블릿 줄의 한 칸 */
export interface TabletCell {
  /** 둘이면 위아래로 쌓아 높이를 똑같이 나눈다 */
  ids: readonly WidgetId[]
  /** 줄 폭에서 차지하는 몫 */
  share: number
}

export interface TabletRow {
  /** 참이면 카드 없이 배경 위에 선다. 첫 칸이 남은 폭을 쓰고 나머지 칸은 내용 폭이라 몫을 보지 않는다 */
  bare?: boolean
  cells: readonly TabletCell[]
}

function row(...cells: readonly (readonly [share: number, ...ids: WidgetId[]])[]): TabletRow {
  return { cells: cells.map(([share, ...ids]) => ({ share, ids })) }
}

/**
 * 태블릿의 줄. 폰의 4칸 좌표로는 2:1 로 나눈 줄과 위아래로 쌓은 칸을 적을 수 없어 따로 둔다.
 *
 * 상태를 가진 위젯(대표 캐릭터 · 빠른 이동 · 남은 스케줄 · 이번 주 수입)은 두 방향 모두 줄의 첫 칸이다. 격자가 줄을 첫 위젯 id 로
 * 구분해서, 첫 칸이 아니면 화면을 돌릴 때 새로 마운트되어 고른 탭과 연 시트가 사라진다.
 */
export const TABLET_LAYOUT: Readonly<Record<'mid' | 'wide', readonly TabletRow[]>> = {
  mid: [
    { bare: true, ...row([1, 'representative-character']) },
    row([1, 'reset-countdown']),
    row([2, 'quick-links'], [1, 'maspi']),
    row([1, 'shared-contents']),
    row([1, 'crystal-limit']),
    row([1, 'remaining-schedule']),
    row([1, 'next-party-schedule']),
    row([1, 'weekly-income']),
    row([1, 'top-valuable-item'], [1, 'unpriced-drops']),
  ],
  wide: [
    { bare: true, ...row([1, 'representative-character'], [1, 'reset-countdown']) },
    row([2, 'quick-links'], [1, 'maspi']),
    row([2, 'shared-contents'], [1, 'crystal-limit']),
    row([1, 'remaining-schedule']),
    row([1, 'next-party-schedule']),
    row([2, 'weekly-income'], [1, 'top-valuable-item', 'unpriced-drops']),
  ],
}

/**
 * 지금 방향의 줄. 고른 위젯이 든 줄은 맨 아래로 옮긴다.
 * @param lastIds 보여 줄 것이 없어 맨 아래로 갈 위젯. 한 줄을 혼자 쓰는 위젯만 온다
 */
export function tabletRowsOf(kind: 'mid' | 'wide', lastIds: ReadonlySet<WidgetId>): TabletRow[] {
  const goesLast = (one: TabletRow): boolean => one.cells.some((cell) => cell.ids.some((id) => lastIds.has(id)))
  const rows = TABLET_LAYOUT[kind]
  return [...rows.filter((one) => !goesLast(one)), ...rows.filter(goesLast)]
}

/** 줄의 칸마다의 폭(px). 사이를 뺀 폭을 몫대로 나눈다 */
export function tabletCellWidths(cells: readonly TabletCell[], bodyWidthPx: number): number[] {
  const total = cells.reduce((sum, cell) => sum + cell.share, 0)
  const free = bodyWidthPx - TABLET_GAP_PX * (cells.length - 1)
  return cells.map((cell) => (free * cell.share) / total)
}

/** 이번 주 수익의 순위를 도넛 옆에 두는 가장 좁은 세로 본문. 이보다 좁으면 순위의 캐릭터 이름이 한 글자로 잘린다 */
const RANKS_BESIDE_MIN_BODY_PX = 640

/** 이번 주 수익의 순위가 도넛 오른쪽에 서는가. 아니면 폰처럼 도넛 아래다 */
export function ranksBesideDonut(layout: Pick<ScreenLayout, 'kind' | 'bodyWidthPx'>): boolean {
  return layout.kind === 'wide' || (layout.kind === 'mid' && layout.bodyWidthPx >= RANKS_BESIDE_MIN_BODY_PX)
}

/**
 * 폭을 계산하지 않는 타일의 스타일.
 *
 * `bareFirst` 는 두 방향의 값이 같아야 돌린 뒤 옛 폭이 남지 않는다. `stacked` 의 최소 높이는 가격 미입력의 내용 높이다. 높이를 똑같이
 * 나누기만 하면 옆 위젯이 낮을 때 내용이 카드를 넘친다.
 */
export const TABLET_TILE_STYLE = {
  bareFirst: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  bareRest: { flexShrink: 0 },
  stacked: { flexGrow: 1, flexBasis: 0, minHeight: 92 },
} as const
