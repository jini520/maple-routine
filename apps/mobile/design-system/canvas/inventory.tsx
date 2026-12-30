/**
 * 화면 캔버스의 `App/인벤토리` 페이지. 인벤토리의 부품 · 창 · 시트 · 화면 · 상태다. 칸은 데모 시드처럼 주계정 · 스카니아에 넣은 신념의 연마석 3개 ·
 * 1단계 소울 에테르 3개 · 생명의 연마석 10개 · 솔 에르다 조각 240개와, 데모 장부의 조각에서 센 사냥 조각이다
 */
import type { ReactNode } from 'react'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { INVENTORY_TABS, buildInventoryCells, inventoryTabLabelOf, type InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { INVENTORY_FAILURES } from '@maple-routine/core/features/inventory/copy'
import { huntHoldingsByOwner } from '@maple-routine/core/features/inventory/hunt-owners'
import type { InventoryOwner, InventoryView } from '@maple-routine/core/features/inventory/load'
import { ownerFaceOcid, type OwnerCharacter } from '@maple-routine/core/features/inventory/owner-face'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import type { ToastItem } from '@maple-routine/core/features/toast/store'
import { availableFragmentsOn } from '@maple-routine/core/lib/cashbook/fragment-ledger'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import { WINDOW_EDGE_GAP_PX } from '@maple-routine/core/lib/place-dropdown'
import { CARET_HEIGHT, CARET_OVERLAP } from '@maple-routine/core/lib/popover-anchor'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
import { SOL_ERDA_FRAGMENT_ITEM_KEY, type InventoryItem } from '@maple-routine/core/storage/inventory'

import { TABULAR_NUMS } from '../../src/constants/style/text-styles'
import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_MAPLE_ID_NAMES, DEMO_MVP_GRADE } from '../demo'
import { View } from '../native'
import { Text } from '../parts/atoms/Text'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { ToastStack } from '../parts/organisms/Toast'
import { InventoryAddSheet } from '../screens/inventory/InventoryAddSheet'
import { InventoryEditSheet } from '../screens/inventory/InventoryEditSheet'
import { CellView, DEVICE_CELL_SIZE, EmptyCell } from '../screens/inventory/InventoryGrid'
import { InventoryItemBlock, InventorySaleSheet } from '../screens/inventory/InventorySaleSheet'
import { InventoryCellMenu, InventoryDeleteModal, InventoryScreen, type InventoryScene } from '../screens/inventory/InventoryScreen'
import { InventoryTabs } from '../screens/inventory/InventoryTabs'
import { TabScreen } from './frame'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'
import { FAITH_SOLD, FRAGMENT_MOVES, LEDGER_NOW, TODAY } from './ledger'

function noop(): void {}

/** 넣은 아이템 한 줄. 넣은 그대로 남아 있다 */
function stored(id: string, itemKey: string, itemKindKey: string, quantity: number, purchased: number): InventoryItem {
  return { id, accountId: DEMO_MAPLE_ID, worldKey: 'scania', itemKey, itemKindKey, quantity, used: 0, purchased, remaining: quantity, ringLevel: null }
}

/** 데모 시드의 넣은 아이템. 연마석 둘은 가계부 구매를 보관한 것이고, 소울 에테르 · 솔 에르다 조각은 다른 경로로 넣은 것이다 */
const ITEMS: readonly InventoryItem[] = [
  stored('14c689bf-2571-48aa-bb80-0b245a1ee3e5', 'faith_whetstone', 'consumable', 3, 3),
  stored('08d60b49-c433-4f7e-b39b-bbab102d68ad', 'soul_ether_1', 'consumable', 3, 0),
  stored('07895b2b-e25d-478c-a2e6-06722b7009ec', 'life_whetstone', 'consumable', 10, 10),
  stored('991839a9-d1fc-4f05-892c-2059c2336911', SOL_ERDA_FRAGMENT_ITEM_KEY, 'etc', 240, 0),
]

/** 얼굴을 고를 때 보는 캐릭터. 데모 캐릭터 전부이고 모두 조회된다 */
const OWNER_CHARACTERS: readonly OwnerCharacter[] = DEMO_CHARACTERS.map((character) => ({
  ocid: character.ocid,
  name: character.name,
  level: character.level,
  accountId: character.mapleId,
  worldKey: character.worldKey,
  unavailable: false,
}))

/** 앱의 대표 캐릭터. today 페이지와 같다 */
const REPRESENTATIVE_OCID = ADELE.ocid

/** 오늘 남은 사냥 조각. 앱처럼 캐릭터마다 남은 조각을 세고, 메이플 ID · 월드마다 1개 이상인 캐릭터만 더한다 */
const HUNTS = huntHoldingsByOwner(
  [...new Set(FRAGMENT_MOVES.map((move) => move.ocid))].map((ocid) => ({
    ocid,
    itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY,
    quantity: availableFragmentsOn(FRAGMENT_MOVES.filter((move) => move.ocid === ocid), TODAY),
  })),
  OWNER_CHARACTERS,
  (ocid) => OWNER_CHARACTERS.find((each) => each.ocid === ocid) ?? { accountId: null, worldKey: null },
  REPRESENTATIVE_OCID,
  (ocid) => OWNER_CHARACTERS.find((each) => each.ocid === ocid)?.name ?? '',
)

const CELLS = buildInventoryCells({
  pendingDrops: [],
  hunts: HUNTS,
  items: ITEMS,
  faceOf: (accountId, worldKey) => ownerFaceOcid({ accountId, worldKey }, OWNER_CHARACTERS, REPRESENTATIVE_OCID),
  dropFaceOf: (ocid) => ocid,
})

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

/** 넣기 시트의 메이플 ID · 월드 보기. 앱처럼 캐릭터 차례로 메이플 ID · 월드마다 하나다 */
const OWNERS: readonly InventoryOwner[] = OWNER_CHARACTERS.flatMap((character, index) => {
  const { accountId, worldKey } = character
  if (accountId === null || worldKey === null) return []
  if (OWNER_CHARACTERS.slice(0, index).some((each) => each.accountId === accountId && each.worldKey === worldKey)) return []
  const faceOcid = ownerFaceOcid({ accountId, worldKey }, OWNER_CHARACTERS, REPRESENTATIVE_OCID)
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
function itemCell(itemKey: string): InventoryItemCell {
  const cell = CELLS.find((each): each is InventoryItemCell => each.kind === 'item' && each.itemKey === itemKey)
  if (cell === undefined) throw new Error(`칸이 없다: ${itemKey}`)
  return cell
}

/** 칸의 전체 탭 자리 */
function indexOf(cell: InventoryCell): number {
  return CELLS.indexOf(cell)
}

const LIFE = itemCell('life_whetstone')
const FAITH = itemCell('faith_whetstone')
const OTHER_FRAGMENTS = itemCell(SOL_ERDA_FRAGMENT_ITEM_KEY)
const HUNT = (() => {
  const cell = CELLS.find((each) => each.kind === 'hunt')
  if (cell === undefined) throw new Error('사냥 조각 칸이 없다')
  return cell
})()

/** 장면의 시각 상자. 판매 시트의 날짜가 화면의 오늘로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={LEDGER_NOW}>{children}</SceneClockContext.Provider>
}

const ALL: InventoryScene = { data: DATA, tab: 'all' }

/** 인벤토리 탭 화면 한 장. `overlay` 는 하단 바까지 덮는 시트 · 창이다 */
function inventoryScene(name: string, scene: InventoryScene, overlay?: ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Inventory" overlay={overlay}>
          <InventoryScreen scene={scene} />
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 부품 하나의 칸. 장면의 시각 상자 안에 그린다 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

/** 메뉴 칸에서 꼬리가 보이는 높이. 상자 위 끝이 이만큼 내려와 선다 */
const CARET_SHOWN = CARET_HEIGHT - CARET_OVERLAP
/** 메뉴 상자의 높이. 글자 줄 셋(40)과 위아래 안 여백(6)이다 */
const MENU_HEIGHT = 40 * 3 + 6 * 2

const PARTS_ITEMS: readonly PartItem[] = [
  part('InventoryCell · 여러 자리', DEVICE_CELL_SIZE, DEVICE_CELL_SIZE, () => <CellView cell={LIFE} size={DEVICE_CELL_SIZE} face={DATA.faces[LIFE.faceOcid] ?? null} index={0} onPress={noop} />),
  part('InventoryCell · 한 자리', DEVICE_CELL_SIZE, DEVICE_CELL_SIZE, () => <CellView cell={FAITH} size={DEVICE_CELL_SIZE} face={DATA.faces[FAITH.faceOcid] ?? null} index={0} onPress={noop} />),
  part('InventoryEmptyCell', DEVICE_CELL_SIZE, DEVICE_CELL_SIZE, () => <EmptyCell size={DEVICE_CELL_SIZE} />),
  part('InventoryTabs', 358, 32, () => (
    <InventoryTabs testID="inventory-tabs" options={INVENTORY_TABS} selected="all" onSelect={noop} labelOf={inventoryTabLabelOf} />
  )),
  part('ItemBlock', 326, 76, () => (
    <InventoryItemBlock
      cell={LIFE}
      owner={DATA.owners[LIFE.item.id] ?? ''}
      right={<Text className="text-xs text-text-muted" style={TABULAR_NUMS}>{`${LIFE.count.toLocaleString()}개`}</Text>}
    />
  )),
  // 메뉴는 칸을 가리키는 팝오버라 위에 꼬리가 달린다. 칸 위 끝에서 꼬리를 내리고, 팝오버가 화면 아래 끝에 두는 여백을 아래에 더한다
  part('InventoryCellMenu', 120, CARET_SHOWN + MENU_HEIGHT + WINDOW_EDGE_GAP_PX, () => (
    <View className="flex-1">
      <InventoryCellMenu cell={LIFE} anchor={{ left: 0, top: 0, width: 120, height: 0 }} edgeGap={0} />
    </View>
  )),
]

function FaqOf(): React.JSX.Element | null {
  const faq = useFaqSheet('inventory')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 · 창 하나의 칸. 기기 폭에 시트 높이와 아래 여백 10 을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

/** 칸의 판매 시트 */
function saleSheet(cell: InventoryItemCell): ReactNode {
  return <InventorySaleSheet cell={cell} owner={DATA.owners[cell.item.id] ?? ''} mvpGrade={DEMO_MVP_GRADE} onClose={noop} />
}

const EDIT_SHEET = <InventoryEditSheet cell={LIFE} owner={DATA.owners[LIFE.item.id] ?? ''} onClose={noop} />
const ADD_SHEET = <InventoryAddSheet owners={OWNERS} onClose={noop} />
const DELETE_MODAL = <InventoryDeleteModal cell={LIFE} owner={DATA.owners[LIFE.item.id] ?? ''} />
/** `삭제` 가 서버 답을 기다리는 확인 창. 창은 서버가 받은 뒤에 닫힌다 */
const DELETE_WAITING = <InventoryDeleteModal cell={LIFE} owner={DATA.owners[LIFE.item.id] ?? ''} removing />
/** 서버가 삭제를 받지 않았을 때의 토스트. 닫을 때까지 남는다 */
const DELETE_FAILED: ToastItem = { id: 'inventory-delete-failed', variant: 'error', message: INVENTORY_FAILURES.remove, duration: null }

/** 가격을 아직 넣지 않은 드롭 하나를 맨 앞에 둔 칸. 데모 장부의 신념의 연마석 드롭에서 가격만 비운 것이다 */
const PENDING_CELLS = buildInventoryCells({
  pendingDrops: [{ ...FAITH_SOLD.drop, priceState: null, priceMeso: null, pricedAt: null, priceSplitMode: null, pricePartySize: null }],
  hunts: HUNTS,
  items: ITEMS,
  faceOf: (accountId, worldKey) => ownerFaceOcid({ accountId, worldKey }, OWNER_CHARACTERS, REPRESENTATIVE_OCID),
  dropFaceOf: (ocid) => ocid,
})

/** 드롭 칸의 메뉴에서 `기록 안함` 이 서버 답을 기다리는 장면. 메뉴는 서버가 받은 뒤에 닫힌다 */
const DROP_MENU_WAITING: InventoryScene = {
  data: {
    ...DATA,
    cells: PENDING_CELLS,
    faces: Object.fromEntries(
      DEMO_CHARACTERS.filter((character) => PENDING_CELLS.some((cell) => cell.faceOcid === character.ocid)).map((character) => [
        character.ocid,
        { name: character.name, imageUrl: character.imageUrl, unavailable: false },
      ]),
    ),
  },
  tab: 'all',
  menuIndex: PENDING_CELLS.findIndex((cell) => cell.kind === 'drop'),
  menuWaiting: true,
}

/** 시트 칸의 높이는 브라우저에 그린 시트 높이에 아래 여백 10 을 더한 값이다 */
const LAYER_ITEMS: readonly PartItem[] = [
  layer('InventorySaleSheet · 아이템', 476, () => saleSheet(LIFE)),
  layer('InventorySaleSheet · 기타 조각', 446, () => saleSheet(OTHER_FRAGMENTS)),
  layer('InventoryEditSheet', 281, () => EDIT_SHEET),
  layer('InventoryAddSheet', 249, () => ADD_SHEET),
  layer('InventoryScreen · NoticeModal', 300, () => DELETE_MODAL),
  layer('InventoryScreen · FaqSheet', 501, () => <FaqOf />),
]

/** App/Modal 에 놓는 창 칸. 이 페이지의 창 · 시트 칸 그대로다 */
export const MODAL_ITEMS: readonly PartItem[] = LAYER_ITEMS

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...inventoryScene('세로 전체', ALL), device: 'tablet-port' },
  { ...inventoryScene('세로 칸 메뉴', { ...ALL, menuIndex: indexOf(LIFE) }), device: 'tablet-port' },
  { ...inventoryScene('세로 아이템 판매', ALL, saleSheet(LIFE)), device: 'tablet-port' },
  { ...inventoryScene('가로 전체', ALL), device: 'tablet-land' },
  { ...inventoryScene('가로 칸 메뉴', { ...ALL, menuIndex: indexOf(LIFE) }), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/인벤토리',
  rows: [
    [
      { kind: 'parts', id: 'inventory-parts', title: '인벤토리 · 부품', width: 1240, items: PARTS_ITEMS },
      { kind: 'parts', id: 'inventory-layers', title: '인벤토리 · 창 · 시트', width: 1330, items: LAYER_ITEMS },
    ],
    [
      { kind: 'screens', id: 'inventory-screen', title: '인벤토리 · 화면', themes: ALL_THEMES, scenes: [inventoryScene('전체', ALL)] },
      {
        kind: 'screens',
        id: 'inventory-state',
        title: '인벤토리 · 상태',
        themes: TWO_THEMES,
        scenes: [
          inventoryScene('불러오는 중', { ...ALL, records: 'loading' }),
          inventoryScene('불러오지 못함', { ...ALL, records: 'failed' }),
          inventoryScene('소비 탭', { ...ALL, tab: 'consumable' }),
          inventoryScene('칸 메뉴 · 소비', { ...ALL, menuIndex: indexOf(LIFE) }),
          inventoryScene('칸 메뉴 · 사냥 조각', { ...ALL, menuIndex: indexOf(HUNT) }),
          inventoryScene('아이템 판매', ALL, saleSheet(LIFE)),
          inventoryScene('기타 조각 판매', ALL, saleSheet(OTHER_FRAGMENTS)),
          inventoryScene('아이템 수정', ALL, EDIT_SHEET),
          inventoryScene('아이템 넣기', ALL, ADD_SHEET),
          inventoryScene('아이템 삭제 확인', ALL, DELETE_MODAL),
          inventoryScene('아이템 삭제 · 서버 답을 기다림', ALL, DELETE_WAITING),
          // 가운데 창이 열려 있는 동안의 토스트는 화면 위쪽에 선다. 하단 바 위의 자리는 창의 스크림에 가려진다
          inventoryScene('아이템 삭제 · 서버가 받지 않음', ALL, <>{DELETE_MODAL}<ToastStack place="top" toasts={[DELETE_FAILED]} /></>),
          inventoryScene('드롭 칸 메뉴 · 기록 안함이 서버 답을 기다림', DROP_MENU_WAITING),
          inventoryScene('아이템 없음', { ...ALL, data: { cells: [], faces: {}, owners: {} } }),
        ],
      },
    ],
  ],
}
