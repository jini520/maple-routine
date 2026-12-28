/**
 * 넣은 아이템의 `수정`. 그 칸에 지금 남은 개수만 고친다. 아이템 · 주인은 바꿀 수 없어 아이템 블록 하나에 모으고 수량 칸만 따로
 * 둔다. 넣은 아이템에는 날짜가 없어 머리에 날짜가 없다.
 */
import { useState } from 'react'
import { View } from 'react-native'

import { Text } from '../../components/atoms'
import { BottomSheet } from '../../components/organisms/BottomSheet/BottomSheet'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { editInventoryRemaining } from '@maple-routine/core/features/inventory/actions'
import { INVENTORY_FAILURES } from '@maple-routine/core/features/inventory/copy'
import { useInventoryEditForm } from '@maple-routine/core/features/inventory/edit-form'
import { inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { SaveRow } from '../cashbook/income/form-shared'
import { AmountInput, FieldCard, FieldRow } from '../cashbook/sheet-fields'
import { InventoryItemBlock } from './InventorySaleSheet'

export function InventoryEditSheet(props: { cell: InventoryItemCell; owner: string; onClose: () => void }): React.JSX.Element {
  const { cell } = props
  const form = useInventoryEditForm(cell)
  const [saving, setSaving] = useState(false)

  async function save(): Promise<void> {
    setSaving(true)
    try {
      await editInventoryRemaining(cell.item.id, form.remaining)
      props.onClose()
    } catch (error) {
      // 다른 기기 때문에 거절된 저장은 저장 실행기가 이미 알렸고, 다시 눌러도 같은 답이라 닫는다.
      if (isSaveRejected(error)) {
        props.onClose()
        return
      }
      useToastStore.getState().showError(INVENTORY_FAILURES.edit)
      setSaving(false)
    }
  }

  return (
    <BottomSheet
      testId="inventory-edit-sheet"
      label="아이템 수정"
      onClose={props.onClose}
      closeDisabled={saving}
      header={<Text className="text-base font-bold text-text">아이템 수정</Text>}
      footer={<SaveRow editing canSave={form.canSave && !saving} saving={saving} onSave={() => void save()} />}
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
