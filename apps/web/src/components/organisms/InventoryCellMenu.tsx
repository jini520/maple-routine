'use client'

import { inventoryMenuOf, type InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { RefObject } from 'react'

import { Spinner } from '../atoms/Spinner'
import { AnchoredPopover, CARET_REACH } from '../molecules/AnchoredPopover'

/**
 * 인벤토리 칸에 붙는 메뉴. 꼬리 끝이 누른 아이템의 그림에 닿는다. 보기는 칸의 종류마다 core `inventoryMenuOf` 가 내고, 되돌릴 수 없는 `삭제` 는 빨간 글자다.
 * `busyLabel` 의 줄은 서버 답을 기다리는 저장이다. 그 줄이 글자 대신 스피너를 그리고 모든 줄이 잠긴다.
 *
 * @example <InventoryCellMenu cell={menu.cell} anchor={menuAnchor} anchorRect={menu.rect} onChoose={(label) => choose(menu.cell, label)} onClose={close} />
 */
export function InventoryCellMenu({
  cell,
  anchor,
  anchorRect,
  busyLabel = null,
  onChoose,
  onClose,
}: {
  readonly cell: InventoryCell
  /** 메뉴를 붙인 칸. 바깥 누르기를 가를 때 칸 자신은 바깥이 아니다 */
  readonly anchor: RefObject<HTMLElement | null>
  /** 칸을 누른 순간의 자리(`cellMenuAnchorOf`) */
  readonly anchorRect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  /** 서버 답을 기다리는 줄의 글자. 없으면 `null` */
  readonly busyLabel?: string | null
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
            disabled={busyLabel !== null}
            aria-busy={busyLabel === label}
            onClick={() => onChoose(label)}
            className={`relative flex h-8 items-center rounded-lg pr-3 pl-2.5 text-xs font-semibold hover:bg-field ${label === '삭제' ? 'text-rise' : 'text-text'}`}
          >
            {/* 글자를 지우면 줄 폭이 바뀐다. 숨기기만 하고 자리를 둔다 */}
            <span className={busyLabel === label ? 'invisible' : undefined}>{label}</span>
            {busyLabel === label ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <Spinner size={16} inButton />
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </AnchoredPopover>
  )
}
