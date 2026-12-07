import { BackpackIcon } from './icons'

/**
 * 수입·지출 2차 메뉴 끝의 인벤토리 창 단추. 인벤토리는 페이지가 아니라 떠 있는 창이라 주소가 없어, 밑줄 칸이 아니라 가방과 글자를 단
 * 알약이다. 열려 있는 동안은 `accentSoft` 바탕에 `accentInk` 다.
 *
 * @example
 * <InventoryButton open={inventoryOpen} onPress={toggleInventory} />
 */
export function InventoryButton({ open, onPress }: { readonly open: boolean; readonly onPress: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={onPress}
      className={`ml-1.5 flex items-center gap-1 self-center rounded-full py-[3px] pr-2.5 pl-2 text-sm whitespace-nowrap ${
        open ? 'bg-accent-soft text-accent-ink' : 'bg-field text-text hover:bg-hover'
      }`}
    >
      <BackpackIcon size={16} className={open ? 'text-accent-ink' : 'text-text-muted'} />
      인벤토리
    </button>
  )
}
