import { inventoryCellKeyOf, type InventoryCell, type InventoryTab } from '@maple-routine/core/features/inventory/cells'
import type { InventoryFace } from '@maple-routine/core/features/inventory/load'
import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { InventoryCellButton, InventoryEmptyCell } from '../molecules/InventoryCell'
import { InventoryKindTabs } from '../molecules/InventoryKindTabs'

/** 한 줄의 칸 수 */
const COLUMNS = 5
/** 판이 늘 보이는 줄 수. 시안의 판 높이다 */
const ROWS = 6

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
 * 인벤토리의 종류 탭과 다섯 칸 판. 떠 있는 창(`InventoryWindow`)과 좁은 폭의 페이지(`InventoryPage`)가 함께 쓴다.
 *
 * 판은 여섯 줄까지 빈 자리를 빈 칸으로 채운다. 칸이 서른을 넘으면 창은 높이를 못박은 판 안에서 굴리고 스크롤 막대는 숨긴다. 막대가 폭을
 * 먹으면 다섯째 칸이 잘린다. 페이지는 판이 길어지고 페이지가 구른다. 페이지 안에 구르는 판이 또 있으면 손가락이 어디를 미는지에 따라 다른
 * 것이 움직인다.
 *
 * @example <InventoryBoard cells={cells} faces={faces} tab={tab} onSelectTab={setTab} menuCellKey={null} onPressCell={openMenu} />
 */
export function InventoryBoard(props: InventoryBoardProps) {
  const rows = Math.max(ROWS, Math.ceil(props.cells.length / COLUMNS))
  const empties = rows * COLUMNS - props.cells.length
  return (
    <div className="flex min-h-0 flex-col">
      <InventoryKindTabs selected={props.tab} onSelect={props.onSelectTab} />
      {props.placeholder === undefined ? (
        <ul
          aria-label="칸"
          className="grid h-[353px] grid-cols-5 content-start gap-[5px] overflow-y-auto overscroll-contain rounded-b-xl bg-panel p-2 [scrollbar-width:none] phone:h-auto phone:overflow-visible phone:rounded-b-[14px] [&::-webkit-scrollbar]:hidden"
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
        <div className="flex h-[353px] min-h-0 flex-col justify-center rounded-b-xl bg-panel p-2 phone:rounded-b-[14px]">{props.placeholder}</div>
      )}
    </div>
  )
}

/** `＋ 아이템 넣기` 버튼. 창은 바닥에, 페이지는 제목 줄에 둔다 */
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
