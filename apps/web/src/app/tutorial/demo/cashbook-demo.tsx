/** 데모 화면 가운데 가계부 · 수입 기록 창 · 인벤토리 */
import { amountsOfDays, type DayRecord } from '@maple-routine/core/features/cashbook/records'
import { useCashbookPeriod } from '@maple-routine/core/features/cashbook/use-cashbook-period'
import { inventoryCellKeyOf } from '@maple-routine/core/features/inventory/cells'
import { DEMO_CHARACTERS, KANG_EUNHO } from '@maple-routine/core/features/tutorial/demo/characters'
import {
  DEMO_FRAGMENTS,
  demoHuntRecord,
  demoIncomeRecords,
  demoInventory,
  demoSaleRecord,
} from '@maple-routine/core/features/tutorial/demo/loot'
import type { CashbookScene, InventoryScene } from '@maple-routine/core/features/tutorial/demo/scenes'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'

import { cellMenuAnchorOf } from '../../../components/molecules/InventoryCell'
import { CashbookModal } from '../../../components/organisms/CashbookModal'
import type { InventoryBoardProps } from '../../../components/organisms/InventoryBoard'
import { InventoryCellMenu } from '../../../components/organisms/InventoryCellMenu'
import { InventoryPage } from '../../../components/organisms/InventoryPage'
import { InventoryWindow } from '../../../components/organisms/InventoryWindow'
import { placeInventoryWindow } from '../../../features/inventory/window-place'
import { useDemoSize } from '../../../lib/demo-stage'
import type { ViewportSize } from '../../../lib/use-viewport-size'
import { CashbookView } from '../../cashbook/cashbook-view'
import { DemoPage } from './demo-page'
import { noop } from './demo-props'

type ModalProps = ComponentProps<typeof CashbookModal>

/** 창이 저장소와 넥슨 대신 읽는 값. 렌더마다 새 함수면 폼이 되풀이해서 읽는다 */
const WINDOW = {
  kind: 'income',
  characters: DEMO_CHARACTERS,
  accounts: [],
  lastPointRate: null,
  lastHunts: {},
  typedMesoRates: {},
  lastBossIncomeTransfers: {},
  lastEpicDungeonRewards: {},
  hexaStorageChecks: { useStorage: false, storageAsSpend: false },
  loadMesoRate: () => new Promise<never>(noop),
  loadRememberedLevels: async () => ({}),
  loadHexaStorages: async () => null,
  loadHuntCoreStorage: async () => ({}),
  loadHuntFragmentFloor: async () => 0,
  loadHuntCoreFloors: async () => ({}),
  onSave: noop,
  onSaveMany: noop,
  onSaveSpend: noop,
  onClose: noop,
} as const satisfies Partial<ModalProps>

/** 강은호가 팔기 전에 보관한 조각 */
const loadFragmentStorage = async (ocid: string): Promise<number> => (ocid === KANG_EUNHO.ocid ? DEMO_FRAGMENTS : 0)

function seedOf(scene: CashbookScene, now: Date): ModalProps['seed'] {
  if (scene.sheet === 'hunt') return { category: 'hunting', record: demoHuntRecord(now, scene.hunt) }
  if (scene.sheet === 'sale') return { category: 'hunt_loot_sale', record: demoSaleRecord(now, false) }
  return undefined
}

export function CashbookDemo({
  scene,
  now,
  inventoryOpen,
}: {
  readonly scene: CashbookScene
  readonly now: Date
  /** 넓은 폭의 가방 단추가 열린 모양인가 */
  readonly inventoryOpen?: boolean
}) {
  const period = useCashbookPeriod(now)
  const dayRecords = demoIncomeRecords(scene, now).map((record): DayRecord => ({ kind: 'income', record, characterName: KANG_EUNHO.name }))
  return (
    <DemoPage pathname="/cashbook" inventoryOpen={inventoryOpen} subMenuOpened={scene.subMenu}>
      <CashbookView
        faq={null}
        fetchedAt={now.toISOString()}
        period={period}
        amounts={amountsOfDays({ [period.todayDateKey]: dayRecords })}
        dayRecords={dayRecords}
        expandedKey={null}
        menuOpened={scene.dial}
        onAdd={noop}
        onMovePeriod={noop}
        onToday={noop}
        onSelectDate={noop}
        onToggleRow={noop}
        onOpenRecord={noop}
        canOpenRecord={() => true}
        onOpenEnhancedItem={noop}
      />
    </DemoPage>
  )
}

/** 가계부 위에 여는 수입 기록 창 */
export function IncomeSheetDemo({ scene, now }: { readonly scene: CashbookScene; readonly now: Date }) {
  const today = getCurrentKstDateKey(now)
  return (
    <CashbookModal
      // 창은 적어 둔 값을 처음에만 읽는다.
      key={`${scene.sheet}-${scene.hunt}`}
      {...WINDOW}
      dateKey={today}
      todayDateKey={today}
      floorDateKey={today}
      loadFragmentStorage={loadFragmentStorage}
      seed={seedOf(scene, now)}
    />
  )
}

const { cells: CELLS, faces: FACES } = demoInventory()
const FRAGMENT_CELL = CELLS[0]!

function boardOf(scene: InventoryScene): InventoryBoardProps {
  return {
    cells: CELLS,
    faces: FACES,
    tab: 'all',
    onSelectTab: noop,
    menuCellKey: scene.menu ? inventoryCellKeyOf(FRAGMENT_CELL) : null,
    onPressCell: noop,
  }
}

/** 넓은 폭에서 가계부 위에 떠 있는 인벤토리 창 */
export function InventoryWindowDemo({ scene, size }: { readonly scene: InventoryScene; readonly size: ViewportSize }) {
  return (
    <InventoryWindow
      {...boardOf(scene)}
      collapsed={false}
      onCollapse={noop}
      position={placeInventoryWindow(null, false, size)}
      onMove={noop}
      onAdd={noop}
      onClose={noop}
    />
  )
}

/** 1024 미만의 인벤토리 페이지 */
export function InventoryPageDemo({ scene }: { readonly scene: InventoryScene }) {
  return (
    <DemoPage pathname="/inventory">
      <InventoryPage {...boardOf(scene)} onAdd={noop} />
    </DemoPage>
  )
}

/** 조각 칸에 붙는 메뉴. 창이나 페이지가 놓인 뒤와 화면 크기가 바뀐 뒤 칸의 위치를 재서 연다 */
export function CellMenuDemo() {
  const place = useRef<HTMLSpanElement>(null)
  const anchor = useRef<HTMLElement | null>(null)
  const [rect, setRect] = useState<ReturnType<typeof cellMenuAnchorOf> | null>(null)
  const size = useDemoSize()
  useLayoutEffect(() => {
    anchor.current = place.current?.parentElement?.querySelector<HTMLElement>('ul[aria-label="칸"] button') ?? null
    setRect(anchor.current === null ? null : cellMenuAnchorOf(anchor.current))
  }, [size])
  return (
    <>
      <span ref={place} hidden />
      {rect === null ? null : <InventoryCellMenu cell={FRAGMENT_CELL} anchor={anchor} anchorRect={rect} onChoose={noop} onClose={noop} />}
    </>
  )
}
