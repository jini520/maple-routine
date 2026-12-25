import { InventoryButton } from '../../components/atoms/InventoryButton'

/**
 * 가방 단추의 자리. 가계부의 떠 있는 ＋(지름 56, 오른쪽 · 아래 24)와 가운데 줄을 맞춰 ＋ 가 서고 질 때 옆으로 흔들리지 않는다. 모달 ·
 * ＋ 를 펼친 막 · 인벤토리 창보다 아래다. 좁은 폭 페이지의 바닥 고정 영역이 서 있는 동안은 `globals.css` 의 `[data-bottom-dock]` 규칙이
 * 그 위로 올린다.
 */
const TOGGLE_PLACE = 'fixed right-[calc(1.75rem+var(--scrollbar-gap))] z-30 transition-[bottom] duration-150 motion-reduce:transition-none'

/**
 * 오른쪽 아래에 떠 있는 가방 단추
 *
 * @param props.raised ＋ 가 서 있는 동안이면 그 위 12 로 올라간다
 * @example <InventoryToggle open={open} raised={raised} onPress={toggle} />
 */
export function InventoryToggle({ open, raised, onPress }: { readonly open: boolean; readonly raised: boolean; readonly onPress: () => void }) {
  return (
    <div data-inventory-toggle className={`${TOGGLE_PLACE} ${raised ? 'bottom-[92px]' : 'bottom-7'}`}>
      <InventoryButton open={open} onPress={onPress} />
    </div>
  )
}
