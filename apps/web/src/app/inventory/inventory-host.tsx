'use client'

import { saveIncomeRecord, saveIncomeRecords } from '@maple-routine/core/features/cashbook/record-actions'
import { loadFragmentStorage, loadHuntCoreStorage } from '@maple-routine/core/features/cashbook/records'
import { useTrackedCharacters } from '@maple-routine/core/features/cashbook/use-tracked-characters'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { addToInventory, editInventoryRemaining, removeInventoryRemaining, skipDrop } from '@maple-routine/core/features/inventory/actions'
import { SAVE_ROUTES } from '@maple-routine/core/features/manual-save/routes'
import { failWithToast, useSaveWait } from '@maple-routine/core/features/manual-save/use-save-wait'
import { useInventoryOwners } from '@maple-routine/core/features/inventory/add-form'
import { cellsOfInventoryTab, inventoryCellKeyOf, type InventoryCell, type InventoryTab } from '@maple-routine/core/features/inventory/cells'
import { INVENTORY_FAILURES } from '@maple-routine/core/features/inventory/copy'
import type { HuntOwner } from '@maple-routine/core/features/inventory/hunt-owners'
import { useInventory } from '@maple-routine/core/features/inventory/query'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'

import { ErrorState } from '../../components/molecules/ErrorState'
import { cellMenuAnchorOf } from '../../components/molecules/InventoryCell'
import { LoadingState } from '../../components/molecules/LoadingState'
import { DropPriceEntryModal } from '../../components/organisms/DropPriceEntryModal'
import { FaqModal } from '../../components/organisms/FaqModal'
import type { InventoryBoardProps } from '../../components/organisms/InventoryBoard'
import { InventoryCellMenu } from '../../components/organisms/InventoryCellMenu'
import {
  HuntSaleModal,
  InventoryAddModal,
  InventoryDeleteConfirm,
  InventoryEditModal,
  InventorySaleModal,
} from '../../components/organisms/InventoryModals'
import { InventoryPage } from '../../components/organisms/InventoryPage'
import { InventoryWindow } from '../../components/organisms/InventoryWindow'
import { placeInventoryWindow } from '../../features/inventory/window-place'
import { useInventoryWindowStore } from '../../features/inventory/window-store'
import { useFrame } from '../../frame/use-frame'
import { useViewportSize } from '../../lib/use-viewport-size'
import { afterPageEntryReleased } from '../../navigation/back-closes-page'
import { locateMenu } from '../../navigation/menu'
import { useBackClosesWindow } from '../../navigation/phone-pages'
import { InventoryToggle } from './inventory-toggle'

const INVENTORY_PATH = '/inventory'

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

/**
 * 인벤토리와 가방 단추의 배선. 로그인한 셸(`SessionLayer`)에 선다.
 *
 * 넓은 폭은 오른쪽 아래의 가방 단추가 여닫는 떠 있는 창이라 페이지를 옮겨도 그대로다. 1024 미만은 `/inventory` 의 본문 자리
 * (`InventoryPageSlot`)에 서는 페이지다. 창을 연 채 좁히면 창만 숨기고 보던 페이지에 남으며, 다시 넓히면 창이 보인다. 넓은 폭에는 이
 * 페이지가 없어, 페이지를 보다가 넓히거나 주소를 바로 열면 보스 수입으로 옮겨 창을 연다.
 *
 * 셸이 이 층을 내리면(로그아웃) 창을 닫고 처음 자리로 돌린다. 다음에 로그인한 사람에게 앞 사람이 옮긴 자리 · 열린 창이 남지 않게 한다.
 *
 * @example {isReady ? <InventoryHost /> : null}
 */
export function InventoryHost() {
  const open = useInventoryWindowStore((state) => state.open)
  const raised = useInventoryWindowStore((state) => state.raised)
  const onPage = locateMenu(usePathname()).sub?.path === INVENTORY_PATH
  const router = useRouter()
  const frame = useFrame()
  const wide = frame === 'wide'
  const [opened, setOpened] = useState<Opened | null>(null)
  useEffect(() => () => useInventoryWindowStore.getState().reset(), [])

  // 다른 페이지로 옮기면 페이지 위의 창도 닫는다. 넓혀서 옮긴 것이면 창 위에 남긴다.
  const [wasOnPage, setWasOnPage] = useState(onPage)
  if (wasOnPage !== onPage) {
    setWasOnPage(onPage)
    if (!onPage && !wide) setOpened(null)
  }

  useBackClosesWindow(opened !== null && !wide, frame === 'phone', () => setOpened(null))
  // 위의 훅이 더한 방문 기록을 걷기 시작한 뒤에 돌아야 한다. 먼저 옮기면 걷는 뒤로 가기가 옮긴 주소를 되돌린다.
  useEffect(() => {
    if (!onPage || !wide) return
    useInventoryWindowStore.getState().show()
    afterPageEntryReleased(() => router.replace('/profit'))
  }, [onPage, wide, router])

  function close(): void {
    setOpened(null)
    useInventoryWindowStore.getState().close()
  }

  return (
    <>
      <InventoryToggle open={open} raised={raised} onPress={open ? close : useInventoryWindowStore.getState().toggle} />
      {open || onPage ? (
        <OpenInventory opened={opened} setOpened={setOpened} shape={wide ? (open ? 'window' : 'hidden') : onPage ? 'page' : 'hidden'} onClose={close} />
      ) : null}
    </>
  )
}

/** 판이 서는 모양. `hidden` 은 창을 연 채 1024 미만으로 좁힌 동안이다 */
type InventoryShape = 'window' | 'page' | 'hidden'

/**
 * 열린 인벤토리. 칸을 읽고, 칸 메뉴와 메뉴가 여는 창을 세운다. 폭이 바뀌면 창과 페이지가 서로 바뀌고, 고른 탭과 위에 연 창은 남는다.
 */
function OpenInventory({
  opened,
  setOpened,
  shape,
  onClose,
}: {
  readonly opened: Opened | null
  readonly setOpened: Dispatch<SetStateAction<Opened | null>>
  readonly shape: InventoryShape
  readonly onClose: () => void
}) {
  const pageSlot = useInventoryWindowStore((state) => state.pageSlot)
  const collapsed = useInventoryWindowStore((state) => state.collapsed)
  const moved = useInventoryWindowStore((state) => state.moved)
  const viewport = useViewportSize()
  const faq = useFaqSheet('inventory')
  const [now] = useState(() => new Date())
  const { data, records } = useInventory(now)
  const [tab, setTab] = useState<InventoryTab>('all')
  const [menu, setMenu] = useState<{ readonly cell: InventoryCell; readonly rect: ReturnType<typeof cellMenuAnchorOf> } | null>(null)
  /** 메뉴를 붙인 칸. 바깥 누르기를 가를 때 칸 자신은 바깥이 아니다 */
  const menuAnchor = useRef<HTMLElement | null>(null)

  // 칸 메뉴는 누른 칸에 붙어 있어, 그 칸이 사라지면 함께 닫는다.
  const [menuShape, setMenuShape] = useState(shape)
  if (menuShape !== shape) {
    setMenuShape(shape)
    setMenu(null)
  }

  const menuKey = menu === null ? null : inventoryCellKeyOf(menu.cell)
  const ownerOf = (cell: InventoryItemCell) => data?.owners[cell.item.id] ?? ''
  // 저장하는 동안 닫고 다른 창을 열었으면, 끝난 저장이 새 창을 닫지 않는다.
  const close = () => setOpened((current) => (current === opened ? null : current))

  /** 메뉴의 `기록 안함` 이 서버 답을 기다린다. 메뉴는 그동안 열려 있다 */
  const skipWait = useSaveWait(() => setMenu(null))
  /** 메뉴가 기다리는 동안에는 메뉴를 닫는 창의 조작(접기 · 옮기기 · 닫기)을 하지 않는다. 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다 */
  const unlessWaiting = (act: () => void) => () => {
    if (skipWait.waiting === null) act()
  }

  function pressCell(cell: InventoryCell, element: HTMLElement): void {
    // 기다리는 메뉴를 다른 칸의 메뉴로 바꾸면, 끝난 저장이 새 메뉴를 닫는다.
    if (skipWait.waiting !== null) return
    // 열린 메뉴의 칸을 다시 누르면 닫는다.
    if (inventoryCellKeyOf(cell) === menuKey) {
      setMenu(null)
      return
    }
    menuAnchor.current = element
    setMenu({ cell, rect: cellMenuAnchorOf(element) })
  }

  function choose(cell: InventoryCell, label: string): void {
    if (cell.kind === 'drop' && label !== '판매') {
      // 확인을 묻지 않는다. 드롭 기록 시트의 `가격 수정` 에서 되돌릴 수 있다. 메뉴는 서버가 받은 뒤에 닫는다.
      void skipWait.run(() => failWithToast(() => skipDrop(cell.drop), INVENTORY_FAILURES.dropPrice))
      return
    }
    setMenu(null)
    if (cell.kind === 'drop') {
      setOpened({ kind: 'dropSale', cell })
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

  const board: InventoryBoardProps = {
    cells: cellsOfInventoryTab(data?.cells ?? [], tab),
    faces: data?.faces ?? {},
    tab,
    onSelectTab: setTab,
    menuCellKey: menuKey,
    onPressCell: pressCell,
    placeholder:
      records.state === 'ready' ? undefined : records.state === 'loading' ? (
        <LoadingState message="불러오고 있어요" />
      ) : (
        <ErrorState title="인벤토리를 불러오지 못했습니다" description="네트워크 상태를 확인해주세요" action={{ label: '다시 시도', onClick: records.retry }} />
      ),
  }
  const onAdd = () => setOpened({ kind: 'add' })
  const onFaq = faq === null ? undefined : () => setOpened({ kind: 'faq' })

  return (
    <>
      {shape === 'page' && pageSlot !== null ? createPortal(<InventoryPage {...board} onAdd={onAdd} onFaq={onFaq} />, pageSlot) : null}
      {shape === 'window' ? (
        <InventoryWindow
          {...board}
          collapsed={collapsed}
          onCollapse={(next) => {
            if (skipWait.waiting !== null) return
            setMenu(null)
            useInventoryWindowStore.getState().setCollapsed(next)
          }}
          position={placeInventoryWindow(moved, collapsed, viewport)}
          // 끄는 동안 화면 안에 가둔 자리를 둔다. 밖으로 나가면 머리를 잡을 수 없다.
          onMove={(point) => {
            if (skipWait.waiting !== null) return
            setMenu(null)
            useInventoryWindowStore.getState().moveTo(placeInventoryWindow(point, collapsed, viewport))
          }}
          onAdd={onAdd}
          onFaq={onFaq}
          onClose={unlessWaiting(onClose)}
        />
      ) : null}

      {menu === null ? null : (
        <InventoryCellMenu
          cell={menu.cell}
          anchor={menuAnchor}
          anchorRect={menu.rect}
          busyLabel={skipWait.waiting === null ? null : '기록 안함'}
          onChoose={(label) => choose(menu.cell, label)}
          onClose={() => {
            if (skipWait.waiting === null) setMenu(null)
          }}
        />
      )}

      {opened?.kind === 'dropSale' ? (
        // 칸 얼굴과 같은 캐릭터다. 캐릭터 관리에서 뺀 캐릭터의 드롭은 대표 캐릭터로 보인다.
        <DropPriceEntryModal drop={opened.cell.drop} characterName={data?.faces[opened.cell.faceOcid]?.name ?? ''} onClose={close} />
      ) : null}
      {opened?.kind === 'huntSale' ? <HuntSaleHost itemKey={opened.itemKey} owner={opened.owner} onClose={close} /> : null}
      {opened?.kind === 'itemSale' ? <InventorySaleModal cell={opened.cell} owner={ownerOf(opened.cell)} onSave={(draft) => saveIncomeRecord(draft, {}, SAVE_ROUTES.inventorySale)} onClose={close} /> : null}
      {opened?.kind === 'edit' ? (
        <InventoryEditModal
          cell={opened.cell}
          owner={ownerOf(opened.cell)}
          onSave={(remaining) => failWithToast(() => editInventoryRemaining(opened.cell.item.id, remaining), INVENTORY_FAILURES.edit)}
          onClose={close}
        />
      ) : null}
      {opened?.kind === 'delete' ? (
        <InventoryDeleteConfirm
          cell={opened.cell}
          owner={ownerOf(opened.cell)}
          // 창은 서버가 받은 뒤에 닫는다. 받지 않으면 알리고 던져서 창을 연 채로 둔다.
          onDelete={() => failWithToast(() => removeInventoryRemaining(opened.cell.item.id), INVENTORY_FAILURES.remove)}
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
  return <InventoryAddModal owners={owners} onSave={(item) => failWithToast(() => addToInventory(item), INVENTORY_FAILURES.add)} onClose={onClose} />
}

/**
 * 사냥 조각 · 코어 판매 창. 가계부 기록 창처럼 추적 캐릭터를 읽되, 그 칸의 메이플 ID · 월드 캐릭터만 폼에 준다. 칸에 든 뺀 캐릭터의
 * 보유는 얼굴 캐릭터의 줄이 함께 센다. 목록과 `모든 캐릭터` 가 칸의 개수와 같아야 그 칸의 조각만 판다.
 */
function HuntSaleHost({ itemKey, owner, onClose }: { readonly itemKey: string; readonly owner: HuntOwner; readonly onClose: () => void }) {
  const { ocids, faceOcid, untracked } = owner
  const tracked = useTrackedCharacters()
  const characters = useMemo(() => tracked.filter((each) => ocids.includes(each.ocid)), [tracked, ocids])
  const dataStartDate = useDataStartDateStore((state) => state.startDateKey)
  return (
    <HuntSaleModal
      itemKey={itemKey}
      characters={characters}
      standIn={{ ocid: faceOcid, untracked }}
      dataStartDate={dataStartDate}
      loadFragmentStorage={loadFragmentStorage}
      loadHuntCoreStorage={loadHuntCoreStorage}
      onSave={(draft) => saveIncomeRecord(draft, {}, SAVE_ROUTES.inventoryHuntSale)}
      onSaveMany={(drafts) => saveIncomeRecords(drafts, SAVE_ROUTES.inventoryHuntSale)}
      onClose={onClose}
    />
  )
}
