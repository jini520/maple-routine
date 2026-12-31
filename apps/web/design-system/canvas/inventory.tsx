/**
 * 화면 캔버스의 `Web/인벤토리` 페이지. 칸은 앱 캔버스의 인벤토리처럼 주계정 · 스카니아에 넣은 신념의 연마석 3개 · 1단계 소울 에테르 3개 ·
 * 생명의 연마석 10개 · 솔 에르다 조각 240개와, 데모 장부의 조각에서 센 사냥 조각이다. 창은 셸이 모든 페이지에 띄우는 창이라 가계부 · 보스
 * 수입 페이지를 화면 한 장으로 자르고 그 위에 띄운다. 칸 메뉴가 여는 창은 홀로 그린다. 1024 미만에서는 창 대신 `/inventory` 페이지라 끝에 따로
 * 그린다
 */
import { useRef, useState, type ReactNode } from 'react'

import { inventoryCellKeyOf, buildInventoryCells, type InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { huntHoldingsByOwner } from '@maple-routine/core/features/inventory/hunt-owners'
import { catalogEntryOf, type CatalogItem } from '@maple-routine/core/features/inventory/catalog'
import type { InventoryOwner, InventoryView } from '@maple-routine/core/features/inventory/load'
import { ownerFaceOcid, type OwnerCharacter } from '@maple-routine/core/features/inventory/owner-face'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { availableFragmentsOn } from '@maple-routine/core/lib/cashbook/fragment-ledger'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
import { SOL_ERDA_FRAGMENT_ITEM_KEY, type InventoryItem } from '@maple-routine/core/storage/inventory'

import { ErrorState } from '../../src/components/molecules/ErrorState'
import { cellLabelOf, cellMenuAnchorOf } from '../../src/components/molecules/InventoryCell'
import { LoadingState } from '../../src/components/molecules/LoadingState'
import { InventoryCellMenu } from '../../src/components/organisms/InventoryCellMenu'
import {
  HuntSaleModal,
  InventoryAddModal,
  InventoryDeleteConfirm,
  InventoryEditModal,
  InventorySaleModal,
} from '../../src/components/organisms/InventoryModals'
import { InventoryPage } from '../../src/components/organisms/InventoryPage'
import { InventoryWindow } from '../../src/components/organisms/InventoryWindow'
import {
  INVENTORY_WINDOW_COLLAPSED_HEIGHT,
  INVENTORY_WINDOW_HEIGHT,
  INVENTORY_WINDOW_WIDTH,
  placeInventoryWindow,
  type WindowPoint,
} from '../../src/features/inventory/window-place'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_MAPLE_ID_NAMES } from '../demo'
import { WEEKLY as PROFIT_WEEKLY, ProfitPage } from './boss-profit'
import { CHARACTERS, CashbookPage, loadFragmentStorage, WEEKLY as CASHBOOK_WEEKLY } from './cashbook'
import { noop, pending, Pressed, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'
import { FAITH_SOLD, FRAGMENT_MOVES, TODAY } from './ledger'

const BOTH: readonly WebTheme[] = ['light', 'dark']
const saved = (): Promise<void> => Promise.resolve()

/** 넣은 아이템 한 줄. 넣은 그대로 남아 있다 */
function stored(id: string, itemKey: string, itemKindKey: string, quantity: number, purchased: number): InventoryItem {
  return { id, accountId: DEMO_MAPLE_ID, worldKey: 'scania', itemKey, itemKindKey, quantity, used: 0, purchased, remaining: quantity, ringLevel: null }
}

/** 데모 시드의 넣은 아이템. 앱 캔버스의 인벤토리와 같다 */
const ITEMS: readonly InventoryItem[] = [
  stored('14c689bf-2571-48aa-bb80-0b245a1ee3e5', 'faith_whetstone', 'consumable', 3, 3),
  stored('08d60b49-c433-4f7e-b39b-bbab102d68ad', 'soul_ether_1', 'consumable', 3, 0),
  stored('07895b2b-e25d-478c-a2e6-06722b7009ec', 'life_whetstone', 'consumable', 10, 10),
  stored('991839a9-d1fc-4f05-892c-2059c2336911', SOL_ERDA_FRAGMENT_ITEM_KEY, 'etc', 240, 0),
]

/** 장비 판매 창에만 쓰는 몽환의 벨트. 데모 장부가 판 장비이고 창 칸에는 없다 */
const BELT = stored('5d2f7a10-8c3e-4b61-9f04-2e7b6c1d9a35', 'dreamy_belt', 'equipment', 1, 0)

/** 얼굴을 고를 때 보는 캐릭터. 데모 캐릭터 전부이고 모두 조회된다 */
const OWNER_CHARACTERS: readonly OwnerCharacter[] = DEMO_CHARACTERS.map((character) => ({
  ocid: character.ocid,
  name: character.name,
  level: character.level,
  accountId: character.mapleId,
  worldKey: character.worldKey,
  unavailable: false,
}))

/** 오늘 남은 사냥 조각. 배선처럼 캐릭터마다 남은 조각을 세고, 메이플 ID · 월드마다 1개 이상인 캐릭터만 더한다 */
const HUNTS = huntHoldingsByOwner(
  [...new Set(FRAGMENT_MOVES.map((move) => move.ocid))].map((ocid) => ({
    ocid,
    itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY,
    quantity: availableFragmentsOn(FRAGMENT_MOVES.filter((move) => move.ocid === ocid), TODAY),
  })),
  OWNER_CHARACTERS,
  (ocid) => OWNER_CHARACTERS.find((each) => each.ocid === ocid) ?? { accountId: null, worldKey: null },
  ADELE.ocid,
  (ocid) => OWNER_CHARACTERS.find((each) => each.ocid === ocid)?.name ?? '',
)

function cellsOf(items: readonly InventoryItem[], pendingDrops: Parameters<typeof buildInventoryCells>[0]['pendingDrops'] = []): InventoryCell[] {
  return buildInventoryCells({
    pendingDrops,
    hunts: HUNTS,
    items: [...items],
    faceOf: (accountId, worldKey) => ownerFaceOcid({ accountId, worldKey }, OWNER_CHARACTERS, ADELE.ocid),
    dropFaceOf: (ocid) => ocid,
  })
}

const CELLS = cellsOf(ITEMS)

const DATA: InventoryView = {
  cells: CELLS,
  faces: Object.fromEntries(
    DEMO_CHARACTERS.filter((character) => CELLS.some((cell) => cell.faceOcid === character.ocid)).map((character) => [
      character.ocid,
      { name: character.name, imageUrl: character.imageUrl, unavailable: false },
    ]),
  ),
  owners: Object.fromEntries(ITEMS.map((item) => [item.id, `${mapleIdNameOf(item.accountId, DEMO_MAPLE_ID_NAMES)} · ${worldNameOf(item.worldKey, item.worldKey)}`])),
}

/** 넣기 창의 메이플 ID · 월드 보기. 배선처럼 캐릭터 차례로 메이플 ID · 월드마다 하나다 */
const OWNERS: readonly InventoryOwner[] = OWNER_CHARACTERS.flatMap((character, index) => {
  const { accountId, worldKey } = character
  if (accountId === null || worldKey === null) return []
  if (OWNER_CHARACTERS.slice(0, index).some((each) => each.accountId === accountId && each.worldKey === worldKey)) return []
  const faceOcid = ownerFaceOcid({ accountId, worldKey }, OWNER_CHARACTERS, ADELE.ocid)
  const mapleIdName = mapleIdNameOf(accountId, DEMO_MAPLE_ID_NAMES)
  return [
    {
      accountId,
      worldKey,
      mapleIdName,
      characterName: OWNER_CHARACTERS.find((each) => each.ocid === faceOcid)?.name ?? '',
      label: `${mapleIdName} · ${worldNameOf(worldKey, worldKey)}`,
    },
  ]
})

/** 아이템 key 의 넣은 아이템 칸 */
function itemCell(cells: readonly InventoryCell[], itemKey: string): InventoryItemCell {
  const cell = cells.find((each): each is InventoryItemCell => each.kind === 'item' && each.itemKey === itemKey)
  if (cell === undefined) throw new Error(`칸이 없다: ${itemKey}`)
  return cell
}

function catalogItem(itemKey: string): CatalogItem {
  const item = catalogEntryOf(itemKey, null)
  if (item === null) throw new Error(`카탈로그에 없다: ${itemKey}`)
  return item
}

/** 가격을 아직 넣지 않은 드롭 하나를 맨 앞에 둔 칸. 데모 장부의 신념의 연마석 드롭에서 가격만 비운 것이다 */
const PENDING_CELLS = cellsOf(ITEMS, [{ ...FAITH_SOLD.drop, priceState: null, priceMeso: null, pricedAt: null, priceSplitMode: null, pricePartySize: null }])
const PENDING_DATA: Pick<InventoryView, 'cells' | 'faces'> = {
  cells: PENDING_CELLS,
  faces: Object.fromEntries(
    DEMO_CHARACTERS.filter((character) => PENDING_CELLS.some((cell) => cell.faceOcid === character.ocid)).map((character) => [
      character.ocid,
      { name: character.name, imageUrl: character.imageUrl, unavailable: false },
    ]),
  ),
}
const PENDING_DROP = (() => {
  const cell = PENDING_CELLS.find((each) => each.kind === 'drop')
  if (cell === undefined) throw new Error('드롭 칸이 없다')
  return cell
})()

const LIFE = itemCell(CELLS, 'life_whetstone')
const SOUL_ETHER = itemCell(CELLS, 'soul_ether_1')
const FRAGMENT = itemCell(CELLS, SOL_ERDA_FRAGMENT_ITEM_KEY)
const BELT_CELL = itemCell(cellsOf([BELT]), 'dreamy_belt')
const OWNER_LABEL = DATA.owners[LIFE.item.id] ?? ''

/** 옮긴 창의 왼쪽 위. Figma 가 끌어 옮긴 자리다 */
const MOVED: WindowPoint = { x: 640, y: 296 }
const VIEWPORT = { width: PAGE_WIDTH, height: VIEWPORT_HEIGHT }

/**
 * 누른 칸과 칸 메뉴. 배선처럼 칸을 누르면 그 칸의 그림에 메뉴를 붙인다
 * @param waiting 메뉴 줄의 저장이 끝나지 않는 장면. 누른 줄이 서버 답을 기다리는 그림으로 남는다
 */
function useCellMenu(waiting = false) {
  const [menu, setMenu] = useState<{ readonly cell: InventoryCell; readonly rect: ReturnType<typeof cellMenuAnchorOf> } | null>(null)
  const [busyLabel, setBusyLabel] = useState<string | null>(null)
  const anchor = useRef<HTMLElement | null>(null)
  return {
    menuCellKey: menu === null ? null : inventoryCellKeyOf(menu.cell),
    onPressCell: (cell: InventoryCell, element: HTMLElement) => {
      anchor.current = element
      setMenu({ cell, rect: cellMenuAnchorOf(element) })
    },
    menu:
      menu === null ? null : (
        <InventoryCellMenu
          cell={menu.cell}
          anchor={anchor}
          anchorRect={menu.rect}
          busyLabel={busyLabel}
          onChoose={waiting ? setBusyLabel : noop}
          onClose={noop}
        />
      ),
  }
}

/** 1024 미만의 인벤토리 페이지 */
function BagPage({ theme }: { readonly theme: WebTheme }): React.JSX.Element {
  const { menuCellKey, onPressCell, menu } = useCellMenu()
  return (
    <WebPage pathname="/inventory" theme={theme}>
      <InventoryPage
        cells={DATA.cells}
        faces={DATA.faces}
        tab="all"
        onSelectTab={noop}
        menuCellKey={menuCellKey}
        onPressCell={onPressCell}
        onAdd={noop}
        onFaq={noop}
      />
      {menu}
    </WebPage>
  )
}

/** 창 하나와 칸 메뉴 */
function WindowScene({
  moved,
  collapsed,
  placeholder,
  waiting,
}: {
  readonly moved: WindowPoint | null
  readonly collapsed: boolean
  readonly placeholder?: ReactNode
  /** 가격을 아직 넣지 않은 드롭 칸을 둔 창에서 메뉴 줄의 저장이 끝나지 않는 장면 */
  readonly waiting?: boolean
}): React.JSX.Element {
  const { menuCellKey, onPressCell, menu } = useCellMenu(waiting)
  const data = waiting === true ? PENDING_DATA : DATA
  return (
    <>
      <InventoryWindow
        cells={data.cells}
        faces={data.faces}
        tab="all"
        onSelectTab={noop}
        collapsed={collapsed}
        onCollapse={noop}
        position={placeInventoryWindow(moved, collapsed, VIEWPORT)}
        onMove={noop}
        menuCellKey={menuCellKey}
        onPressCell={onPressCell}
        onAdd={noop}
        onFaq={noop}
        onClose={noop}
        placeholder={placeholder}
      />
      {menu}
    </>
  )
}

/**
 * 창이 열린 화면 한 장. 페이지를 화면 한 장으로 자르고 그 위에 창을 띄운다
 * @param names 그린 뒤 누를 칸
 */
function bagScene(
  name: string,
  where: 'cashbook' | 'profit',
  place: { readonly moved: WindowPoint | null; readonly collapsed: boolean },
  names?: readonly string[],
  waiting?: boolean,
): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed names={names}>
        {where === 'cashbook' ? (
          <CashbookPage theme={theme} view={CASHBOOK_WEEKLY} bagOpen>
            <WindowScene moved={place.moved} collapsed={place.collapsed} waiting={waiting} />
          </CashbookPage>
        ) : (
          <ProfitPage theme={theme} view={PROFIT_WEEKLY} bagOpen>
            <WindowScene moved={place.moved} collapsed={place.collapsed} />
          </ProfitPage>
        )}
      </Pressed>
    ),
  }
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

const ORIGIN = { moved: null, collapsed: false }

/** 창만 그린 칸에서 창의 왼쪽 위. 칸 둘레 40 안쪽이다 */
const CELL_CORNER: WindowPoint = { x: 40, y: 40 }

/** 기록을 받는 동안과 받지 못했을 때의 창. 배선처럼 칸 자리에 그 상태를 보인다 */
const LOADING_WINDOW = (): React.JSX.Element => (
  <WindowScene moved={CELL_CORNER} collapsed={false} placeholder={<LoadingState message="불러오고 있어요" />} />
)
const FAILED_WINDOW = (): React.JSX.Element => (
  <WindowScene
    moved={CELL_CORNER}
    collapsed={false}
    placeholder={
      <ErrorState title="인벤토리를 불러오지 못했습니다" description="네트워크 상태를 확인해주세요" action={{ label: '다시 시도', onClick: noop }} />
    }
  />
)

/** 칸 메뉴가 여는 창. 창 장면과 `Web/Modal` 의 인벤토리 섹션이 함께 쓴다 */
const SALE_LIFE = (): React.JSX.Element => <InventorySaleModal cell={LIFE} owner={OWNER_LABEL} onSave={saved} onClose={noop} />
const SALE_FRAGMENT = (): React.JSX.Element => <InventorySaleModal cell={FRAGMENT} owner={OWNER_LABEL} onSave={saved} onClose={noop} />
const SALE_BELT = (): React.JSX.Element => <InventorySaleModal cell={BELT_CELL} owner={OWNER_LABEL} onSave={saved} onClose={noop} />
const EDIT = (): React.JSX.Element => <InventoryEditModal cell={LIFE} owner={OWNER_LABEL} onSave={saved} onClose={noop} />
const ADD = (): React.JSX.Element => <InventoryAddModal owners={OWNERS} onSave={saved} onClose={noop} />
const ADD_PICKED = (): React.JSX.Element => (
  <InventoryAddModal owners={OWNERS} initial={{ ownerKey: `${DEMO_MAPLE_ID}|scania`, item: catalogItem('life_whetstone'), quantityText: '10' }} onSave={saved} onClose={noop} />
)
const HUNT_SALE = (): React.JSX.Element => (
  <HuntSaleModal
    itemKey="sol_erda_fragment"
    // 인벤토리는 누른 칸의 메이플 ID · 월드 캐릭터만 넘긴다.
    characters={CHARACTERS.filter((each) => HUNTS[0]?.owner.ocids.includes(each.ocid) === true)}
    dataStartDate={null}
    loadFragmentStorage={loadFragmentStorage}
    loadHuntCoreStorage={async () => ({})}
    onSave={saved}
    onSaveMany={saved}
    onClose={noop}
  />
)
const DELETE = (): React.JSX.Element => <InventoryDeleteConfirm cell={LIFE} owner={OWNER_LABEL} onDelete={noop} onClose={noop} />
/** `삭제` 를 눌러 서버 답을 기다리는 확인 창. 창은 서버가 받은 뒤에 닫힌다 */
const DELETE_WAITING = (): React.JSX.Element => (
  <Pressed names={['삭제']}>
    <InventoryDeleteConfirm cell={LIFE} owner={OWNER_LABEL} onDelete={pending} onClose={noop} />
  </Pressed>
)

/** `Web/Modal` 의 인벤토리 섹션 칸. 창 높이는 칸 메뉴가 여는 창 장면과 같다 */
const MODALS: readonly Scene[] = [
  windowScene('InventoryWindow · 웹 · 펼침', INVENTORY_WINDOW_WIDTH, INVENTORY_WINDOW_HEIGHT + 80, () => <WindowScene moved={CELL_CORNER} collapsed={false} />),
  windowScene('InventoryWindow · 웹 · 접힘', INVENTORY_WINDOW_WIDTH, INVENTORY_WINDOW_COLLAPSED_HEIGHT + 80, () => <WindowScene moved={CELL_CORNER} collapsed />),
  windowScene('InventoryWindow · 웹 · 불러오는 중', INVENTORY_WINDOW_WIDTH, INVENTORY_WINDOW_HEIGHT + 80, LOADING_WINDOW),
  windowScene('InventoryWindow · 웹 · 불러오지 못함', INVENTORY_WINDOW_WIDTH, INVENTORY_WINDOW_HEIGHT + 80, FAILED_WINDOW),
  windowScene('InventoryModals · 웹 · 판매 · 아이템', 480, 591, SALE_LIFE),
  windowScene('InventoryModals · 웹 · 판매 · 조각', 480, 571, SALE_FRAGMENT),
  windowScene('InventoryModals · 웹 · 판매 · 장비', 480, 551, SALE_BELT),
  windowScene('InventoryModals · 웹 · 수정', 480, 365, EDIT),
  windowScene('InventoryModals · 웹 · 넣기', 480, 333, ADD),
  windowScene('InventoryModals · 웹 · 넣기 · 고름', 480, 373, ADD_PICKED),
  windowScene('InventoryModals · 웹 · 사냥 전리품 판매', 480, 796, HUNT_SALE),
  windowScene('InventoryModals · 웹 · 삭제 확인', 400, 328, DELETE),
]

export const page: CanvasPage = {
  name: 'Web/인벤토리',
  rows: [
    [board('web-inventory-cashbook', '인벤토리 · 가계부에서 열기', [bagScene('가방을 누르면 오른쪽 아래에 열린다', 'cashbook', ORIGIN)])],
    [board('web-inventory-profit', '인벤토리 · 페이지를 옮겨도 그대로', [bagScene('옮긴 창은 보스 수입으로 가도 그 자리다', 'profit', { moved: MOVED, collapsed: false })])],
    [
      board('web-inventory-menu', '인벤토리 · 칸 메뉴', [
        bagScene('칸을 누르면 아이템 그림에 메뉴가 붙는다', 'cashbook', ORIGIN, [cellLabelOf(SOUL_ETHER)]),
        bagScene('드롭 칸의 기록 안함을 누르면 서버 답을 기다린다', 'cashbook', ORIGIN, [cellLabelOf(PENDING_DROP), '기록 안함'], true),
      ]),
    ],
    [board('web-inventory-moved', '인벤토리 · 끌어서 옮기기', [bagScene('머리를 끌어 옮긴 창', 'cashbook', { moved: MOVED, collapsed: false })])],
    [board('web-inventory-collapsed', '인벤토리 · 접힘', [bagScene('접으면 머리 한 줄만 남는다', 'cashbook', { moved: null, collapsed: true })])],
    [
      board('web-inventory-modals', '인벤토리 · 칸 메뉴가 여는 창', [
        windowScene('아이템 판매 · 소비', 480, 591, SALE_LIFE),
        windowScene('아이템 판매 · 기타 조각', 480, 571, SALE_FRAGMENT),
        windowScene('아이템 판매 · 장비', 480, 551, SALE_BELT),
        windowScene('아이템 수정', 480, 365, EDIT),
        windowScene('아이템 넣기 · 처음', 480, 333, ADD),
        windowScene('아이템 넣기 · 다 고름', 480, 373, ADD_PICKED),
        windowScene('사냥 전리품 판매', 480, 760, HUNT_SALE),
        windowScene('아이템 삭제 확인', 400, 328, DELETE),
        windowScene('아이템 삭제 · 삭제를 누르면 서버 답을 기다린다', 400, 328, DELETE_WAITING),
      ]),
    ],
    [
      board('web-inventory-phone', '인벤토리 · 좁은 폭', [
        narrowScene('phone', '수입·지출 메뉴의 인벤토리 페이지', (theme) => <BagPage theme={theme} />, { height: 1380 }),
        narrowScene('phone', '칸 메뉴', (theme) => (
          <Pressed names={[cellLabelOf(SOUL_ETHER)]}>
            <BagPage theme={theme} />
          </Pressed>
        )),
      ]),
      board('web-inventory-mid', '인벤토리 · 중간 폭', [
        narrowScene('mid', '수입·지출 메뉴의 인벤토리 페이지', (theme) => <BagPage theme={theme} />, { height: 1301 }),
      ]),
    ],
  ],
  modals: MODALS,
}
