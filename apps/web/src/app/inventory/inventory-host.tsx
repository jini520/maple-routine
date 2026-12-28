'use client'

import { saveIncomeRecord, saveIncomeRecords } from '@maple-routine/core/features/cashbook/record-actions'
import { loadFragmentStorage, loadHuntCoreStorage, loadTrackedCharacters } from '@maple-routine/core/features/cashbook/records'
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
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'

import { InventoryButton } from '../../components/atoms/InventoryButton'
import { ErrorState } from '../../components/molecules/ErrorState'
import { cellMenuAnchorOf } from '../../components/molecules/InventoryCell'
import { LoadingState } from '../../components/molecules/LoadingState'
import type { CashbookCharacter } from '../../components/organisms/CashbookFields'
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
import { usePhonePages } from '../../navigation/phone-pages'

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
 * 인벤토리와 가방 단추의 배선. 로그인한 셸(`SessionLayer`)에 선다. 오른쪽 아래에 떠 있는 가방 단추가 인벤토리를 여닫는다.
 *
 * 중간 · 넓은 폭은 떠 있는 창이라 페이지를 옮겨도 그대로다. 좁은 폭은 보던 페이지의 본문 자리(`InventoryPageSlot`)에 서는 페이지다. 휴대폰의
 * 뒤로 가기로 닫히고, 메뉴로 다른 페이지에 가면 닫는다.
 *
 * 셸이 이 층을 내리면(로그아웃) 창을 닫고 처음 자리로 돌린다. 다음에 로그인한 사람에게 앞 사람이 옮긴 자리 · 열린 창이 남지 않게 한다.
 *
 * @example {isReady ? <InventoryHost /> : null}
 */
export function InventoryHost() {
  const open = useInventoryWindowStore((state) => state.open)
  const phone = useFrame() === 'phone'
  const [opened, setOpened] = useState<Opened | null>(null)
  useEffect(() => () => useInventoryWindowStore.getState().reset(), [])

  function close(): void {
    setOpened(null)
    useInventoryWindowStore.getState().close()
  }
  const { rememberScroll, forgetScroll } = usePhonePages(open ? 1 : 0, phone, (left) => (left === 0 ? close() : setOpened(null)), opened === null ? 0 : 1)
  useClosesOnMenu(open && phone, close, forgetScroll)

  return (
    <>
      <InventoryToggle
        open={open}
        page={open && phone}
        onPress={() => {
          if (open) {
            close()
            return
          }
          rememberScroll()
          useInventoryWindowStore.getState().toggle()
        }}
      />
      {open ? <OpenInventory opened={opened} setOpened={setOpened} page={phone} onClose={close} /> : null}
    </>
  )
}

/**
 * 좁은 폭의 인벤토리 페이지를 메뉴로 닫는 훅. 다른 페이지로 옮기면 닫고, 보던 페이지의 메뉴를 다시 눌러도 닫는다. 보던 페이지의 메뉴는 주소가
 * 그대로라 누른 링크를 본다.
 *
 * @param onLeave 다른 페이지로 옮겨 닫기 직전. 옮긴 페이지를 앞 페이지의 스크롤 위치로 굴리지 않게 한다
 */
function useClosesOnMenu(page: boolean, close: () => void, onLeave: () => void): void {
  const pathname = usePathname()
  const openedAt = useRef(pathname)

  useLayoutEffect(() => {
    if (!page) {
      openedAt.current = pathname
      return
    }
    if (openedAt.current === pathname) return
    openedAt.current = pathname
    onLeave()
    close()
  })

  useEffect(() => {
    if (!page) return
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      if (link !== null && link.origin === window.location.origin && link.pathname === window.location.pathname) close()
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  })
}

/**
 * 가방 단추의 자리. 가계부의 떠 있는 ＋(지름 56, 오른쪽 · 아래 24)와 가운데 줄을 맞춰 ＋ 가 서고 질 때 옆으로 흔들리지 않는다. 모달 ·
 * ＋ 를 펼친 막 · 인벤토리 창보다 아래다. 좁은 폭 페이지의 바닥 고정 영역이 서 있는 동안은 `globals.css` 의 `[data-bottom-dock]` 규칙이
 * 그 위로 올린다.
 */
const TOGGLE_PLACE = 'fixed right-[calc(1.75rem+var(--scrollbar-gap))] z-30 transition-[bottom] duration-150 motion-reduce:transition-none'

/** 오른쪽 아래에 떠 있는 가방 단추. ＋ 가 서 있는 동안은 그 위 12 로 올라간다. 좁은 폭의 페이지가 본문과 함께 ＋ 를 가린 동안은 제자리다 */
function InventoryToggle({ open, page, onPress }: { readonly open: boolean; readonly page: boolean; readonly onPress: () => void }) {
  const raised = useInventoryWindowStore((state) => state.raised) && !page
  return (
    <div data-inventory-toggle className={`${TOGGLE_PLACE} ${raised ? 'bottom-[92px]' : 'bottom-7'}`}>
      <InventoryButton open={open} onPress={onPress} />
    </div>
  )
}

/**
 * 열린 인벤토리. 칸을 읽고, 칸 메뉴와 메뉴가 여는 창을 세운다. 폭이 바뀌면 창과 페이지가 서로 바뀌고, 고른 탭과 위에 연 창은 남는다.
 *
 * @param props.page 좁은 폭의 페이지로 서는가
 */
function OpenInventory({
  opened,
  setOpened,
  page,
  onClose,
}: {
  readonly opened: Opened | null
  readonly setOpened: Dispatch<SetStateAction<Opened | null>>
  readonly page: boolean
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

  const menuKey = menu === null ? null : inventoryCellKeyOf(menu.cell)
  const ownerOf = (cell: InventoryItemCell) => data?.owners[cell.item.id] ?? ''
  // 저장하는 동안 닫고 다른 창을 열었으면, 끝난 저장이 새 창을 닫지 않는다.
  const close = () => setOpened((current) => (current === opened ? null : current))

  /** 메뉴의 `기록 안함` 이 서버 답을 기다린다. 메뉴는 그동안 열려 있다 */
  const skipWait = useSaveWait(() => setMenu(null))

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
      {page ? (
        // 페이지가 설 칸은 본문을 가리며 함께 생긴다.
        pageSlot === null ? null : createPortal(<InventoryPage {...board} onAdd={onAdd} onFaq={onFaq} onBack={onClose} />, pageSlot)
      ) : (
        <InventoryWindow
          {...board}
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
          onAdd={onAdd}
          onFaq={onFaq}
          onClose={onClose}
        />
      )}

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
          onSave={(remaining) => withFailure(INVENTORY_FAILURES.edit, () => editInventoryRemaining(opened.cell.item.id, remaining))}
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
      onSave={(draft) => saveIncomeRecord(draft, {}, SAVE_ROUTES.inventoryHuntSale)}
      onSaveMany={(drafts) => saveIncomeRecords(drafts, SAVE_ROUTES.inventoryHuntSale)}
      onClose={onClose}
    />
  )
}
