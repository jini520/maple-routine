import { BackpackIcon } from './icons'

/**
 * 상단 바의 인벤토리 창 단추. 어느 페이지에서나 창을 열고 닫는다. 인벤토리는 페이지가 아니라 떠 있는 창이라 주소가 없다. 열려 있는
 * 동안은 `accentSoft` 바탕에 `accentInk` 아이콘이다.
 *
 * @example
 * <InventoryButton open={inventoryOpen} onPress={toggleInventory} />
 */
export function InventoryButton({ open, onPress }: { readonly open: boolean; readonly onPress: () => void }) {
  return (
    <button
      type="button"
      aria-label="인벤토리"
      aria-pressed={open}
      onClick={onPress}
      className={`flex h-9 w-11 items-center justify-center rounded-full ${open ? 'bg-accent-soft text-accent-ink' : 'bg-panel text-text-muted hover:bg-field'}`}
    >
      <BackpackIcon size={20} />
    </button>
  )
}
