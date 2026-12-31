import { BackpackIcon } from './icons'

/**
 * 오른쪽 아래에 떠 있는 인벤토리 창 가방 단추. 넓은 폭의 인벤토리는 페이지가 아니라 떠 있는 창이라 이 단추가 연다. 가계부의 떠 있는 ＋ 와 같은
 * 그림자이고, 열려 있는 동안은 `accentSoft` 바탕에 `accentInk` 아이콘이다. 자리는 놓는 쪽이 정한다.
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
      className={`flex size-12 items-center justify-center rounded-full drop-shadow-[0_4px_12px_rgba(4,1,0,0.23)] ${
        open ? 'bg-accent-soft text-accent-ink' : 'bg-popover text-text-muted hover:brightness-95'
      }`}
    >
      <BackpackIcon size={22} />
    </button>
  )
}
