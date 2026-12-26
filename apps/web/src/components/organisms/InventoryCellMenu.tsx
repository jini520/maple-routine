'use client'

import { inventoryMenuOf, type InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { RefObject } from 'react'

import { AnchoredPopover, CARET_REACH } from '../molecules/AnchoredPopover'

/**
 * 인벤토리 칸에 붙는 메뉴. 꼬리 끝이 누른 아이템의 그림에 닿는다. 보기는 칸의 종류마다 core `inventoryMenuOf` 가 내고, 되돌릴 수 없는 `삭제` 는 빨간 글자다.
 *
 * @example <InventoryCellMenu cell={menu.cell} anchor={menuAnchor} anchorRect={menu.rect} onChoose={(label) => choose(menu.cell, label)} onClose={close} />
 */
export function InventoryCellMenu({
  cell,
  anchor,
  anchorRect,
  onChoose,
  onClose,
}: {
  readonly cell: InventoryCell
  /** 메뉴를 붙인 칸. 바깥 누르기를 가를 때 칸 자신은 바깥이 아니다 */
  readonly anchor: RefObject<HTMLElement | null>
  /** 칸을 누른 순간의 자리(`cellMenuAnchorOf`) */
  readonly anchorRect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  readonly onChoose: (label: string) => void
  readonly onClose: () => void
}) {
  return (
    <AnchoredPopover anchor={anchor} anchorRect={anchorRect} gap={CARET_REACH} label={`${inventoryItemNameOf(cell.itemKey)} 메뉴`} onClose={onClose} className="w-[104px] rounded-xl p-[5px]">
      <div role="menu" className="flex flex-col">
        {inventoryMenuOf(cell).map((label) => (
          <button
            key={label}
            type="button"
            role="menuitem"
            onClick={() => onChoose(label)}
            className={`flex h-8 items-center rounded-lg pr-3 pl-2.5 text-xs font-bold hover:bg-field ${label === '삭제' ? 'text-rise' : 'text-text'}`}
          >
            {label}
          </button>
        ))}
      </div>
    </AnchoredPopover>
  )
}
