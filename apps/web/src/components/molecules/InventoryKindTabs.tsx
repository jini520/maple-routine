import { INVENTORY_TABS, inventoryTabLabelOf, type InventoryTab } from '@maple-routine/core/features/inventory/cells'

/**
 * 인벤토리 판 위의 종류 탭. 같은 폭으로 늘어서 판에 붙고, 고른 탭은 판과 같은 `panel` 색이라 판과 한 덩어리로 이어진다. 나머지는 한 단계
 * 어두운 `field` 다. 앱의 `InventoryTabs` 와 같은 모양이고, 세그먼트로 그리면 게임 인벤토리의 느낌이 사라진다.
 *
 * @example <InventoryKindTabs selected={tab} onSelect={setTab} />
 */
export function InventoryKindTabs({ selected, onSelect }: { readonly selected: InventoryTab; readonly onSelect: (tab: InventoryTab) => void }) {
  return (
    <div role="tablist" aria-label="종류" className="flex h-[26px] shrink-0 gap-[3px]">
      {INVENTORY_TABS.map((tab) => {
        const on = tab === selected
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(tab)}
            className={`flex-1 rounded-t-lg text-xs ${on ? 'bg-panel font-bold text-text' : 'bg-field text-text-muted hover:text-text'}`}
          >
            {inventoryTabLabelOf(tab)}
          </button>
        )
      })}
    </div>
  )
}
