'use client'

import { saveIncomeRecord, saveIncomeRecords } from '@maple-routine/core/features/cashbook/record-actions'
import { loadFragmentStorage, loadTrackedCharacters } from '@maple-routine/core/features/cashbook/records'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { addToInventory, editInventoryRemaining, removeInventoryRemaining, skipDrop } from '@maple-routine/core/features/inventory/actions'
import { cellsOfInventoryTab, inventoryCellKeyOf, inventoryMenuOf, type InventoryCell, type InventoryTab } from '@maple-routine/core/features/inventory/cells'
import { INVENTORY_FAILURES } from '@maple-routine/core/features/inventory/copy'
import { inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import { useInventory } from '@maple-routine/core/features/inventory/query'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useEffect, useRef, useState } from 'react'

import { AnchoredPopover } from '../../components/molecules/AnchoredPopover'
import type { CashbookCharacter } from '../../components/organisms/CashbookFields'
import { DropPriceEntryModal } from '../../components/organisms/DropPriceEntryModal'
import { FaqModal } from '../../components/organisms/FaqModal'
import {
  HuntFragmentSaleModal,
  InventoryAddModal,
  InventoryDeleteConfirm,
  InventoryEditModal,
  InventorySaleModal,
} from '../../components/organisms/InventoryModals'
import { InventoryWindow } from '../../components/organisms/InventoryWindow'
import { placeInventoryWindow } from '../../features/inventory/window-place'
import { useInventoryWindowStore } from '../../features/inventory/window-store'
import { useViewportSize } from '../../lib/use-viewport-size'

type DropCell = Extract<InventoryCell, { kind: 'drop' }>

/** 칸 메뉴나 바닥 버튼이 연 창 */
type Opened =
  | { readonly kind: 'dropSale'; readonly cell: DropCell }
  | { readonly kind: 'huntSale' }
  | { readonly kind: 'itemSale'; readonly cell: InventoryItemCell }
  | { readonly kind: 'edit'; readonly cell: InventoryItemCell }
  | { readonly kind: 'delete'; readonly cell: InventoryItemCell }
  | { readonly kind: 'add' }
  | { readonly kind: 'faq' }

function fail(message: string): void {
  useToastStore.getState().showError(message)
}

/** 실패하면 토스트를 띄우고 다시 던진다. 던져야 창이 닫히지 않아 친 값이 남는다 */
async function withFailure(message: string, write: () => Promise<void>): Promise<void> {
  try {
    await write()
  } catch (error) {
    fail(message)
    throw error
  }
}

/**
 * 인벤토리 창의 배선. 로그인한 셸(`SessionLayer`)에 서서 페이지를 옮겨도 창이 그대로다. 상단 바의 가방이 연다.
 *
 * 셸이 이 층을 내리면(로그아웃) 창을 닫고 처음 자리로 돌린다. 다음에 로그인한 사람에게 앞 사람이 옮긴 자리 · 열린 창이 남지 않게 한다.
 *
 * @example {isReady ? <InventoryHost /> : null}
 */
export function InventoryHost() {
  const open = useInventoryWindowStore((state) => state.open)
  useEffect(() => () => useInventoryWindowStore.getState().reset(), [])
  return open ? <InventoryWindowHost /> : null
}

/** 열린 창. 칸을 읽고, 칸 메뉴와 메뉴가 여는 창을 세운다 */
function InventoryWindowHost() {
  const collapsed = useInventoryWindowStore((state) => state.collapsed)
  const moved = useInventoryWindowStore((state) => state.moved)
  const viewport = useViewportSize()
  const faq = useFaqSheet('inventory')
  const [now] = useState(() => new Date())
  const { data } = useInventory(now)
  const [tab, setTab] = useState<InventoryTab>('all')
  const [menu, setMenu] = useState<{ readonly cell: InventoryCell; readonly rect: DOMRect } | null>(null)
  /** 메뉴를 붙인 칸. 바깥 누르기를 가를 때 칸 자신은 바깥이 아니다 */
  const menuAnchor = useRef<HTMLElement | null>(null)
  const [opened, setOpened] = useState<Opened | null>(null)

  const menuKey = menu === null ? null : inventoryCellKeyOf(menu.cell)
  const ownerOf = (cell: InventoryItemCell) => data?.owners[cell.item.id] ?? ''
  const close = () => setOpened(null)

  function pressCell(cell: InventoryCell, element: HTMLElement): void {
    // 열린 메뉴의 칸을 다시 누르면 닫는다.
    if (inventoryCellKeyOf(cell) === menuKey) {
      setMenu(null)
      return
    }
    menuAnchor.current = element
    setMenu({ cell, rect: element.getBoundingClientRect() })
  }

  function choose(cell: InventoryCell, label: string): void {
    setMenu(null)
    if (cell.kind === 'drop') {
      if (label === '판매') setOpened({ kind: 'dropSale', cell })
      // 확인을 묻지 않는다. 드롭 기록 시트의 `가격 수정` 에서 되돌릴 수 있다.
      else void skipDrop(cell.drop).catch(() => fail(INVENTORY_FAILURES.dropPrice))
      return
    }
    if (cell.kind === 'hunt') {
      setOpened({ kind: 'huntSale' })
      return
    }
    if (label === '판매') setOpened({ kind: 'itemSale', cell })
    else if (label === '수정') setOpened({ kind: 'edit', cell })
    else setOpened({ kind: 'delete', cell })
  }

  return (
    <>
      <InventoryWindow
        cells={cellsOfInventoryTab(data?.cells ?? [], tab)}
        faces={data?.faces ?? {}}
        tab={tab}
        onSelectTab={setTab}
        collapsed={collapsed}
        onCollapse={(next) => {
          setMenu(null)
          useInventoryWindowStore.getState().setCollapsed(next)
        }}
        position={placeInventoryWindow(moved, collapsed, viewport)}
        // 끄는 동안 화면 안에 가둔 자리를 둔다. 밖으로 나가면 머리를 잡을 수 없다.
        onMove={(point) => {
          setMenu(null)
          useInventoryWindowStore.getState().moveTo(placeInventoryWindow(point, collapsed, viewport))
        }}
        menuCellKey={menuKey}
        onPressCell={pressCell}
        onAdd={() => setOpened({ kind: 'add' })}
        onFaq={faq === null ? undefined : () => setOpened({ kind: 'faq' })}
        onClose={useInventoryWindowStore.getState().close}
      />

      {menu === null ? null : (
        <AnchoredPopover
          anchor={menuAnchor}
          anchorRect={menu.rect}
          label={`${inventoryItemNameOf(menu.cell.itemKey)} 메뉴`}
          onClose={() => setMenu(null)}
          className="w-[104px] rounded-xl p-[5px]"
        >
          <div role="menu" className="flex flex-col">
            {inventoryMenuOf(menu.cell).map((label) => (
              <button
                key={label}
                type="button"
                role="menuitem"
                onClick={() => choose(menu.cell, label)}
                className={`flex h-8 items-center rounded-lg pr-3 pl-2.5 text-xs font-bold hover:bg-field ${label === '삭제' ? 'text-rise' : 'text-text'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </AnchoredPopover>
      )}

      {opened?.kind === 'dropSale' ? (
        <DropPriceEntryModal drop={opened.cell.drop} characterName={data?.faces[opened.cell.drop.ocid]?.name ?? ''} onClose={close} />
      ) : null}
      {opened?.kind === 'huntSale' ? <HuntFragmentSaleHost onClose={close} /> : null}
      {opened?.kind === 'itemSale' ? <InventorySaleModal cell={opened.cell} owner={ownerOf(opened.cell)} onSave={saveIncomeRecord} onClose={close} /> : null}
      {opened?.kind === 'edit' ? (
        <InventoryEditModal
          cell={opened.cell}
          owner={ownerOf(opened.cell)}
          onSave={(remaining) => withFailure(INVENTORY_FAILURES.edit, () => editInventoryRemaining(opened.cell.item.id, remaining))}
          onClose={close}
        />
      ) : null}
      {opened?.kind === 'delete' ? (
        <InventoryDeleteConfirm
          cell={opened.cell}
          owner={ownerOf(opened.cell)}
          onDelete={() => {
            const id = opened.cell.item.id
            close()
            void removeInventoryRemaining(id).catch(() => fail(INVENTORY_FAILURES.remove))
          }}
          onClose={close}
        />
      ) : null}
      {opened?.kind === 'add' ? (
        <InventoryAddModal onSave={(item) => withFailure(INVENTORY_FAILURES.add, () => addToInventory(item))} onClose={close} />
      ) : null}
      {opened?.kind === 'faq' && faq !== null ? <FaqModal faq={faq} onClose={close} /> : null}
    </>
  )
}

/** 사냥 조각 판매 창. 가계부 기록 창처럼 추적 캐릭터를 읽어 폼에 준다 */
function HuntFragmentSaleHost({ onClose }: { readonly onClose: () => void }) {
  const [characters, setCharacters] = useState<readonly CashbookCharacter[]>([])
  useEffect(() => {
    void loadTrackedCharacters().then(setCharacters, () => undefined)
  }, [])
  return (
    <HuntFragmentSaleModal
      characters={characters}
      loadFragmentStorage={loadFragmentStorage}
      onSave={saveIncomeRecord}
      onSaveMany={saveIncomeRecords}
      onClose={onClose}
    />
  )
}
