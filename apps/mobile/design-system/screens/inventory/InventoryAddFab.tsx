/**
 * 아이템 넣기 시트를 여는 떠 있는 버튼의 브라우저 판. 하단 바 위 층의 오른쪽 아래에 서고, 자리와 크기가 가계부 · 파티 스케줄의 ＋ 와 같다
 */
import type { InventoryAddFab as AppInventoryAddFab } from '../../../src/app/inventory/InventoryAddFab'
import { PlusIcon } from '../../parts/atoms/Icon'
import { Fab, FabAnchor } from '../../parts/molecules/Fab'
import { BottomBarOverlay } from '../../parts/organisms/BottomBar'

/**
 * 아이템 넣기 버튼
 * @example <InventoryAddFab onPress={openAddSheet} />
 */
export function InventoryAddFab(props: Parameters<typeof AppInventoryAddFab>[0]): React.JSX.Element {
  return (
    <BottomBarOverlay>
      <FabAnchor>
        <Fab testID="inventory-add-fab" label="아이템 넣기" onPress={props.onPress}>
          <PlusIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
        </Fab>
      </FabAnchor>
    </BottomBarOverlay>
  )
}
