'use client'

import { saveIncomeRecord, saveIncomeRecords } from '@maple-routine/core/features/cashbook/record-actions'
import { loadFragmentStorage, loadHuntCoreStorage, loadTrackedCharacters } from '@maple-routine/core/features/cashbook/records'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { addToInventory, editInventoryRemaining, removeInventoryRemaining, skipDrop } from '@maple-routine/core/features/inventory/actions'
import { useInventoryOwners } from '@maple-routine/core/features/inventory/add-form'
import { cellsOfInventoryTab, inventoryCellKeyOf, type InventoryCell, type InventoryTab } from '@maple-routine/core/features/inventory/cells'
import { INVENTORY_FAILURES } from '@maple-routine/core/features/inventory/copy'
import type { HuntOwner } from '@maple-routine/core/features/inventory/hunt-owners'
import { useInventory } from '@maple-routine/core/features/inventory/query'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useEffect, useRef, useState } from 'react'

import { InventoryButton } from '../../components/atoms/InventoryButton'
import { ErrorState } from '../../components/molecules/ErrorState'
import { LoadingState } from '../../components/molecules/LoadingState'
import type { CashbookCharacter } from '../../components/organisms/CashbookFields'
import { DropPriceEntryModal } from '../../components/organisms/DropPriceEntryModal'
import { FaqModal } from '../../components/organisms/FaqModal'
import { InventoryCellMenu } from '../../components/organisms/InventoryCellMenu'
import {
  HuntSaleModal,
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
  | { readonly kind: 'huntSale'; readonly itemKey: string; readonly owner: HuntOwner }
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
 * 인벤토리 창과 가방 단추의 배선. 로그인한 셸(`SessionLayer`)에 서서 페이지를 옮겨도 창이 그대로다. 오른쪽 아래에 떠 있는 가방 단추가
 * 창을 여닫는다.
 *
 * 셸이 이 층을 내리면(로그아웃) 창을 닫고 처음 자리로 돌린다. 다음에 로그인한 사람에게 앞 사람이 옮긴 자리 · 열린 창이 남지 않게 한다.
 *
 * @example {isReady ? <InventoryHost /> : null}
 */
export function InventoryHost() {
  const open = useInventoryWindowStore((state) => state.open)
  useEffect(() => () => useInventoryWindowStore.getState().reset(), [])
  return (
    <>
      <InventoryToggle />
      {open ? <InventoryWindowHost /> : null}
    </>
  )
}

/**
 * 가방 단추의 자리. 가계부의 떠 있는 ＋(지름 56, 오른쪽 · 아래 24)와 가운데 줄을 맞춰 ＋ 가 서고 질 때 옆으로 흔들리지 않는다. 모달 ·
 * ＋ 를 펼친 막 · 인벤토리 창보다 아래다. 좁은 폭 계산기의 바닥 고정 영역이 서 있는 동안은 `globals.css` 의 `[data-bottom-dock]` 규칙이
 * 그 위로 올린다.
 */
const TOGGLE_PLACE = 'fixed right-[calc(1.75rem+var(--scrollbar-gap))] z-30 transition-[bottom] duration-150 motion-reduce:transition-none'

/** 오른쪽 아래에 떠 있는 가방 단추. ＋ 가 서 있는 동안은 그 위 12 로 올라간다 */
function InventoryToggle() {
  const open = useInventoryWindowStore((state) => state.open)
  const raised = useInventoryWindowStore((state) => state.raised)
  const toggle = useInventoryWindowStore((state) => state.toggle)
  return (
    <div data-inventory-toggle className={`${TOGGLE_PLACE} ${raised ? 'bottom-[92px]' : 'bottom-7'}`}>
      <InventoryButton open={open} onPress={toggle} />
    </div>
  )
}

/** 열린 창. 칸을 읽고, 칸 메뉴와 메뉴가 여는 창을 세운다 */
function InventoryWindowHost() {
  const collapsed = useInventoryWindowStore((state) => state.collapsed)
  const moved = useInventoryWindowStore((state) => state.moved)
  const viewport = useViewportSize()
  const faq = useFaqSheet('inventory')
  const [now] = useState(() => new Date())
  const { data, records } = useInventory(now)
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
      setOpened({ kind: 'huntSale', itemKey: cell.itemKey, owner: cell.owner })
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
        placeholder={
          records.state === 'ready' ? undefined : records.state === 'loading' ? (
            <LoadingState message="불러오고 있어요" />
          ) : (
            <ErrorState
              title="인벤토리를 불러오지 못했습니다"
              description="네트워크 상태를 확인해주세요"
              action={{ label: '다시 시도', onClick: records.retry }}
            />
          )
        }
      />

      {menu === null ? null : (
        <InventoryCellMenu cell={menu.cell} anchor={menuAnchor} anchorRect={menu.rect} onChoose={(label) => choose(menu.cell, label)} onClose={() => setMenu(null)} />
      )}

      {opened?.kind === 'dropSale' ? (
        // 칸 얼굴과 같은 캐릭터다. 캐릭터 관리에서 뺀 캐릭터의 드롭은 대표 캐릭터로 보인다.
        <DropPriceEntryModal drop={opened.cell.drop} characterName={data?.faces[opened.cell.faceOcid]?.name ?? ''} onClose={close} />
      ) : null}
      {opened?.kind === 'huntSale' ? <HuntSaleHost itemKey={opened.itemKey} owner={opened.owner} onClose={close} /> : null}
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
      {opened?.kind === 'add' ? <InventoryAddHost onClose={close} /> : null}
      {opened?.kind === 'faq' && faq !== null ? <FaqModal faq={faq} onClose={close} /> : null}
    </>
  )
}

/** 아이템 넣기 창. 고를 메이플 ID · 월드 보기를 읽어 창에 준다 */
function InventoryAddHost({ onClose }: { readonly onClose: () => void }) {
  const owners = useInventoryOwners()
  return <InventoryAddModal owners={owners} onSave={(item) => withFailure(INVENTORY_FAILURES.add, () => addToInventory(item))} onClose={onClose} />
}

/**
 * 사냥 조각 · 코어 판매 창. 가계부 기록 창처럼 추적 캐릭터를 읽되, 그 칸의 메이플 ID · 월드 캐릭터만 폼에 준다. 칸에 든 뺀 캐릭터의
 * 보유는 얼굴 캐릭터의 줄이 함께 센다. 목록과 `모든 캐릭터` 가 칸의 개수와 같아야 그 칸의 조각만 판다.
 */
function HuntSaleHost({ itemKey, owner, onClose }: { readonly itemKey: string; readonly owner: HuntOwner; readonly onClose: () => void }) {
  const { ocids, faceOcid, untracked } = owner
  const [characters, setCharacters] = useState<readonly CashbookCharacter[]>([])
  const dataStartDate = useDataStartDateStore((state) => state.startDateKey)
  useEffect(() => {
    void loadTrackedCharacters().then((all) => setCharacters(all.filter((each) => ocids.includes(each.ocid))), () => undefined)
  }, [ocids])
  return (
    <HuntSaleModal
      itemKey={itemKey}
      characters={characters}
      standIn={{ ocid: faceOcid, untracked }}
      dataStartDate={dataStartDate}
      loadFragmentStorage={loadFragmentStorage}
      loadHuntCoreStorage={loadHuntCoreStorage}
      onSave={saveIncomeRecord}
      onSaveMany={saveIncomeRecords}
      onClose={onClose}
    />
  )
}
