/**
 * 넣은 아이템 `수정` 시트의 브라우저 판. 그 칸에 지금 남은 개수만 고친다. 아이템 · 주인은 아이템 블록 하나에 모으고 수량 칸만 따로 둔다.
 * 넣은 아이템에는 날짜가 없어 머리에 날짜가 없다. 수량 · 저장 가능 여부는 앱과 같은 core 폼 훅이 정한다
 */
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { useInventoryEditForm } from '@maple-routine/core/features/inventory/edit-form'
import { inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'

import type { InventoryEditSheet as AppInventoryEditSheet } from '../../../src/app/inventory/InventoryEditSheet'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { SaveRow } from '../cashbook/income/form-shared'
import { AmountInput, FieldCard, FieldRow } from '../cashbook/sheet-fields'
import { InventoryItemBlock } from './InventorySaleSheet'

function noop(): void {}

/**
 * 넣은 아이템 수정 시트
 * @example <InventoryEditSheet cell={cell} owner="주계정 · 스카니아" onClose={close} />
 */
export function InventoryEditSheet(props: Parameters<typeof AppInventoryEditSheet>[0]): React.JSX.Element {
  const { cell } = props
  const form = useInventoryEditForm(cell)
  return (
    <BottomSheet
      testId="inventory-edit-sheet"
      label="아이템 수정"
      onClose={props.onClose}
      header={<Text className="text-base font-bold text-text">아이템 수정</Text>}
      footer={<SaveRow editing canSave={form.canSave} saving={false} onSave={noop} />}
    >
      <View className="gap-3 px-4">
        <FieldCard>
          <InventoryItemBlock cell={cell} owner={props.owner} />
          <FieldRow label="수량">
            <AmountInput
              testID="inventory-edit-quantity"
              label="수량"
              context={inventoryItemNameOf(cell.itemKey)}
              unit="개"
              chips={COUNT_QUICK_ADDS}
              value={form.quantityText}
              onChange={form.setQuantityText}
            />
            <Text className="ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
          </FieldRow>
        </FieldCard>
      </View>
    </BottomSheet>
  )
}
