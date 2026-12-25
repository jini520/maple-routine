/** 데모 화면 가운데 가계부 · 수입 시트 · 인벤토리 */
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { amountsOfDays, type DayRecord } from '@maple-routine/core/features/cashbook/records'
import { useCashbookPeriod } from '@maple-routine/core/features/cashbook/use-cashbook-period'
import { inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import { DEMO_CHARACTERS, KANG_EUNHO } from '@maple-routine/core/features/tutorial/demo/characters'
import {
  DEMO_FRAGMENTS,
  DEMO_FRAGMENT_ITEM_KEY,
  DEMO_FRAGMENT_PRICE,
  DEMO_SOLD_FRAGMENTS,
  demoHuntRecord,
  demoIncomeRecords,
  demoInventory,
  demoSaleRecord,
} from '@maple-routine/core/features/tutorial/demo/loot'
import type { CashbookScene, InventoryScene } from '@maple-routine/core/features/tutorial/demo/scenes'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'

import { InputCardLayer } from '../../../components/organisms/InputCard/InputCardLayer'
import { CashbookView } from '../../cashbook/CashbookScreen'
import { IncomeSheet, type IncomeSheetProps } from '../../cashbook/IncomeSheet'
import { InventoryCellMenu, InventoryView } from '../../inventory/InventoryScreen'
import { DemoPage } from './DemoPage'
import { noop, useAnchorRect } from './demo-props'

/** 시트가 저장소와 넥슨 대신 읽는 값. 렌더마다 새 함수면 폼이 되풀이해서 읽는다 */
const SHEET = {
  characters: DEMO_CHARACTERS,
  accounts: [],
  lastPointRate: null,
  lastHunts: {},
  typedMesoRates: {},
  loadHuntCoreStorage: async () => ({}),
  loadHuntFragmentFloor: async () => 0,
  loadHuntCoreFloors: async () => ({}),
  loadMesoRate: () => new Promise<never>(noop),
  onSave: noop,
  onSaveMany: noop,
  onClose: noop,
} as const satisfies Partial<IncomeSheetProps>

/** 강은호가 팔기 전과 판 뒤에 보관한 조각 */
const loadAllFragments = async (ocid: string): Promise<number> => (ocid === KANG_EUNHO.ocid ? DEMO_FRAGMENTS : 0)
const loadLeftFragments = async (): Promise<number> => DEMO_FRAGMENTS - DEMO_SOLD_FRAGMENTS

function datesOf(now: Date): Pick<IncomeSheetProps, 'dateKey' | 'todayDateKey' | 'earliestDateKey'> {
  const today = getCurrentKstDateKey(now)
  return { dateKey: today, todayDateKey: today, earliestDateKey: today }
}

function seedOf(scene: CashbookScene, now: Date): IncomeSheetProps['seed'] {
  if (scene.sheet === 'hunt') return { category: 'hunting', record: demoHuntRecord(now) }
  if (scene.sheet === 'sale') return { category: 'hunt_loot_sale', record: demoSaleRecord(now, scene.priced) }
  return undefined
}

/** 조각 가격을 친 입력 카드 */
function DemoPriceCard(): React.JSX.Element {
  return (
    <InputCardLayer
      label="개당 가격"
      context={inventoryItemNameOf(DEMO_FRAGMENT_ITEM_KEY)}
      icon="meso"
      unit="메소"
      reading
      chips={FRAGMENT_PRICE_QUICK_ADDS}
      value={String(DEMO_FRAGMENT_PRICE)}
      onConfirm={noop}
      onCancel={noop}
    />
  )
}

export function CashbookDemo({ scene, now }: { scene: CashbookScene; now: Date }): React.JSX.Element {
  const period = useCashbookPeriod(now)
  const dayRecords = demoIncomeRecords(scene, now).map((record): DayRecord => ({ kind: 'income', record, characterName: KANG_EUNHO.name }))
  return (
    <>
      <DemoPage page="Cashbook">
        <CashbookView
          period={period}
          fetchedAt={now.toISOString()}
          amounts={amountsOfDays({ [period.todayDateKey]: dayRecords })}
          dayRecords={dayRecords}
          dialOpen={scene.dial}
          onOpenTradeHistory={noop}
          onToggleRow={noop}
          onOpenRecord={noop}
          onOpenEnhancedItem={noop}
          onAdd={noop}
        />
      </DemoPage>
      {scene.sheet !== null && (
        <IncomeSheet
          // 시트는 적어 둔 값을 처음에만 읽는다.
          key={`${scene.sheet}-${scene.priced}`}
          {...SHEET}
          {...datesOf(now)}
          loadFragmentStorage={loadAllFragments}
          seed={seedOf(scene, now)}
        />
      )}
      {scene.priceCard && <DemoPriceCard />}
    </>
  )
}

export function InventoryDemo({ scene, now }: { scene: InventoryScene; now: Date }): React.JSX.Element {
  const { cells, faces } = demoInventory()
  return (
    <>
      <DemoPage page="Inventory">
        <InventoryView cells={cells} faces={faces} tab="all" state="ready" onSelectTab={noop} onPressCell={noop} onAdd={noop} />
      </DemoPage>
      {scene.menu && <DemoCellMenu cell={cells[0]!} />}
      {scene.sheet && (
        <IncomeSheet
          {...SHEET}
          {...datesOf(now)}
          characters={[KANG_EUNHO]}
          loadFragmentStorage={loadLeftFragments}
          startCategory="hunt_loot_sale"
          startLootKind="fragment"
          standIn={{ ocid: KANG_EUNHO.ocid, untracked: [] }}
        />
      )}
    </>
  )
}

function DemoCellMenu({ cell }: { cell: React.ComponentProps<typeof InventoryCellMenu>['cell'] }): React.JSX.Element {
  return <InventoryCellMenu cell={cell} anchor={useAnchorRect('inventory-fragment')} onChoose={noop} onClose={noop} />
}
