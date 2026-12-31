import { inventoryCellKeyOf, type InventoryCell, type InventoryTab } from '@maple-routine/core/features/inventory/cells'
import type { InventoryFace } from '@maple-routine/core/features/inventory/load'
import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { useElementWidth } from '../../lib/use-element-width'
import { InventoryCellButton, InventoryEmptyCell } from '../molecules/InventoryCell'
import { InventoryKindTabs } from '../molecules/InventoryKindTabs'

/** 떠 있는 창과 좁은 폭 페이지의 한 줄 칸 수 */
const COLUMNS = 5
/** 판이 늘 보이는 줄 수. 시안의 판 높이다 */
const ROWS = 6
/** 중간 폭 페이지의 가장 작은 칸. 폭 390 의 좁은 페이지에 다섯을 놓은 크기다 */
const MIN_CELL = 64
/** 칸 사이 */
const GAP = 5
/** 판의 양옆 안쪽 여백의 합 */
const BOARD_PADDING = 16
/** 폭을 재기 전의 중간 폭 판. 창 폭 820 의 것이다 */
const MID_BOARD_WIDTH = 772

/** 이 폭의 판에서 칸이 `MIN_CELL` 보다 작아지지 않는 가장 많은 칸 수 */
function columnsIn(boardWidth: number): number {
  return Math.floor((boardWidth - BOARD_PADDING + GAP) / (MIN_CELL + GAP))
}

export interface InventoryBoardProps {
  /** 고른 탭의 칸 */
  readonly cells: readonly InventoryCell[]
  readonly faces: Readonly<Record<string, InventoryFace>>
  readonly tab: InventoryTab
  readonly onSelectTab: (tab: InventoryTab) => void
  /** 메뉴가 열린 칸의 key */
  readonly menuCellKey: string | null
  readonly onPressCell: (cell: InventoryCell, element: HTMLElement) => void
  /** 기록을 받는 중이거나 받지 못했을 때 칸 자리에 대신 서는 것. 그동안은 `아이템 넣기` 도 숨는다 */
  readonly placeholder?: ReactNode
}

/**
 * 인벤토리의 종류 탭과 판. 떠 있는 창(`InventoryWindow`)과 1024 미만의 페이지(`InventoryPage`)가 함께 쓴다. 한 줄은 다섯 칸이고, 중간 폭의
 * 페이지는 칸이 64 보다 작아지지 않는 가장 많은 수로 놓는다. 다섯을 그대로 늘리면 폭 820 에서 칸 하나가 146 이 되어 그림 둘레가 빈다.
 *
 * 판은 여섯 줄까지 빈 자리를 빈 칸으로 채운다. 칸이 서른을 넘으면 창은 높이를 못박은 판 안에서 굴리고 스크롤 막대는 숨긴다. 막대가 폭을
 * 먹으면 다섯째 칸이 잘린다. 페이지는 판이 길어지고 페이지가 구른다. 페이지 안에 구르는 판이 또 있으면 손가락이 어디를 미는지에 따라 다른
 * 것이 움직인다.
 *
 * @example <InventoryBoard cells={cells} faces={faces} tab={tab} onSelectTab={setTab} menuCellKey={null} onPressCell={openMenu} />
 */
export function InventoryBoard(props: InventoryBoardProps) {
  const mid = useFrame() === 'mid'
  const [ref, width] = useElementWidth<HTMLDivElement>(MID_BOARD_WIDTH)
  const columns = mid ? columnsIn(width) : COLUMNS
  const rows = Math.max(ROWS, Math.ceil(props.cells.length / columns))
  const empties = rows * columns - props.cells.length
  return (
    <div ref={ref} className="flex min-h-0 flex-col">
      <InventoryKindTabs selected={props.tab} onSelect={props.onSelectTab} />
      {props.placeholder === undefined ? (
        <ul
          aria-label="칸"
          className="grid h-[353px] content-start gap-[5px] overflow-y-auto overscroll-contain rounded-b-xl bg-panel p-2 [scrollbar-width:none] mid:h-auto mid:overflow-visible mid:rounded-b-[14px] phone:h-auto phone:overflow-visible phone:rounded-b-[14px] [&::-webkit-scrollbar]:hidden"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {props.cells.map((cell) => {
            const key = inventoryCellKeyOf(cell)
            return (
              <li key={key}>
                <InventoryCellButton cell={cell} face={props.faces[cell.faceOcid] ?? null} expanded={key === props.menuCellKey} onPress={props.onPressCell} />
              </li>
            )
          })}
          {Array.from({ length: empties }, (_unused, index) => (
            <li key={`empty-${index}`} aria-hidden="true">
              <InventoryEmptyCell />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex h-[353px] min-h-0 flex-col justify-center rounded-b-xl bg-panel p-2 mid:rounded-b-[14px] phone:rounded-b-[14px]">{props.placeholder}</div>
      )}
    </div>
  )
}

/** 떠 있는 창 바닥의 `＋ 아이템 넣기` 버튼. 페이지는 떠 있는 ＋ 가 한다 */
export function InventoryAddButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex h-[30px] shrink-0 items-center gap-[5px] rounded-full bg-accent pr-[13px] pl-[11px] text-sm font-semibold text-on-accent hover:brightness-105"
    >
      <Plus size={16} strokeWidth={2} aria-hidden="true" />
      아이템 넣기
    </button>
  )
}
