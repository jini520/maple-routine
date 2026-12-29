/**
 * 넣은 아이템 · 기타 조각의 `판매`. 가계부 `아이템 판매` 와 같은 칸(장비는 판매 대금, 나머지는 단가 × 수량, 수수료)과 판 날짜를
 * 받는다. 칸이 주인 하나의 것이라 판 기록은 그 메이플 ID 로 한 줄이고, 주인은 아이템 블록 안에 흐린 글자로 선다.
 */
import { useState } from 'react'
import { Image, View } from 'react-native'

import { CellButton, PressableCell, Text } from '../../components/atoms'
import { AmountFigure } from '../../components/molecules/AmountFigure/AmountFigure'
import { BottomSheet } from '../../components/organisms/BottomSheet/BottomSheet'
import { FeeRow } from '../../components/organisms/FeeRow/FeeRow'
import { acceptMesoText, mesoValueOf, settleMesoText } from '@maple-routine/core/lib/meso-input/meso-pad'
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { recordIncome } from '@maple-routine/core/features/cashbook/records'
import { SAVE_ROUTES } from '@maple-routine/core/features/manual-save/routes'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { INVENTORY_FAILURES } from '@maple-routine/core/features/inventory/copy'
import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import { useInventorySaleForm, type InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { SaveRow } from '../cashbook/income/form-shared'
import { AmountInput, FieldCard, FieldRow, MemoInput, SheetDateField } from '../cashbook/sheet-fields'

/**
 * 아이템 블록. 바꿀 수 없는 아이템 · 주인을 한 덩어리로 모은다. 오른쪽에 개수가 선다. 거래 내역 상세 시트도 같은 블록을 쓴다.
 *
 * @param ownerLabel 주인 줄의 이름(`메이플 ID · 월드` · `캐릭터`)
 */
export function ItemBlock(props: {
  icon: ImageAssetRef | null
  name: string
  ownerLabel: string
  owner: string
  right?: React.ReactNode
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <View testID="inventory-item-block" className="gap-0.5 rounded-[10px] bg-card-inset px-3 py-2">
      <View className="min-h-[30px] flex-row items-center gap-2.5">
        {props.icon === null ? (
          <View style={{ width: 26, height: 26 }} />
        ) : (
          <Image source={props.icon} style={{ width: 26, height: 26 }} resizeMode="contain" aria-hidden />
        )}
        <Text className="shrink text-sm font-semibold text-text">{props.name}</Text>
        {props.right !== undefined && <View className="ml-auto shrink-0">{props.right}</View>}
      </View>
      <View className="min-h-7 flex-row items-center gap-3">
        <Text className="shrink-0 text-xs text-text-muted">{props.ownerLabel}</Text>
        <Text className="ml-auto shrink text-right text-sm text-text-muted" numberOfLines={1}>
          {props.owner}
        </Text>
      </View>
      {props.children}
    </View>
  )
}

/** 인벤토리 칸의 아이템 블록. 주인은 메이플 ID · 월드다. */
export function InventoryItemBlock(props: {
  cell: InventoryItemCell
  owner: string
  right?: React.ReactNode
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <ItemBlock
      icon={inventoryItemIconOf(props.cell.itemKey)}
      name={inventoryItemNameOf(props.cell.itemKey)}
      ownerLabel="메이플 ID · 월드"
      owner={props.owner}
      right={props.right}
    >
      {props.children}
    </ItemBlock>
  )
}

export function InventorySaleSheet(props: { cell: InventoryItemCell; owner: string; onClose: () => void }): React.JSX.Element {
  const { cell } = props
  const [todayDateKey] = useState(() => getCurrentKstDateKey(new Date()))
  const form = useInventorySaleForm(cell, todayDateKey)
  const { fragment, equipment, priceLabel, countLabel, priceText } = form
  const [saving, setSaving] = useState(false)

  async function save(): Promise<void> {
    setSaving(true)
    try {
      await recordIncome(form.draft, new Date(), {}, SAVE_ROUTES.inventorySale)
      props.onClose()
    } catch (error) {
      // 다른 기기 때문에 거절된 저장은 저장 실행기가 이미 알렸고, 다시 눌러도 같은 답이라 닫는다.
      if (isSaveRejected(error)) {
        props.onClose()
        return
      }
      useToastStore.getState().showError(INVENTORY_FAILURES.sale)
      setSaving(false)
    }
  }

  const priceInput = (
    <CellButton
      testID="inventory-sale-price"
      role="button"
      aria-label={priceLabel}
      onPress={() =>
        openInputCard({
          label: priceLabel,
          context: inventoryItemNameOf(cell.itemKey),
          icon: 'meso',
          unit: '메소',
          reading: true,
          unitKey: 'itemSale',
          chips: MESO_QUICK_ADDS,
          value: priceText,
          onConfirm: (next) => form.setPriceText(settleMesoText(acceptMesoText(priceText, next))),
        })
      }
      className="h-5 flex-1"
    >
      <Text className="text-right text-sm font-semibold text-text" style={TABULAR_NUMS}>
        {mesoValueOf(priceText).toLocaleString()}
      </Text>
    </CellButton>
  )
  const countInput = (
    <AmountInput
      testID="inventory-sale-quantity"
      label={countLabel}
      context={inventoryItemNameOf(cell.itemKey)}
      unit="개"
      chips={COUNT_QUICK_ADDS}
      value={form.quantityText}
      onChange={form.setQuantityText}
    />
  )

  return (
    <BottomSheet
      testId="inventory-sale-sheet"
      label={form.title}
      onClose={props.onClose}
      closeDisabled={saving}
      header={
        <View className="flex-row items-center justify-between gap-2">
          <Text className="shrink text-base font-bold text-text">{form.title}</Text>
          <SheetDateField
            dateKey={form.dateKey}
            min={form.floorDateKey}
            max={todayDateKey}
            onChange={form.setDateKey}
            testID="inventory-sale-date"
          />
        </View>
      }
      footer={<SaveRow editing={false} canSave={form.canSave && !saving} saving={saving} onSave={() => void save()} />}
    >
      <View className="gap-3 px-4">
        <FieldCard>
          <InventoryItemBlock
            cell={cell}
            owner={props.owner}
            // 장비는 늘 하나라 남은 개수를 적지 않는다.
            right={
              equipment ? undefined : (
                <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>{`${cell.count.toLocaleString()}개`}</Text>
              )
            }
          >
            {fragment && (
              <>
                <PressableCell className="min-h-7 flex-row items-center gap-3">
                  <Text className="shrink-0 text-xs text-text-muted">{priceLabel}</Text>
                  {priceInput}
                  <Text className="-ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
                </PressableCell>
                <PressableCell className="min-h-7 flex-row items-center gap-3">
                  <Text className="shrink-0 text-xs text-text-muted">{countLabel}</Text>
                  {countInput}
                  <Text className="-ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
                </PressableCell>
              </>
            )}
          </InventoryItemBlock>
          {!fragment && (
            <FieldRow label={priceLabel}>
              {priceInput}
              <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
            </FieldRow>
          )}
          {!fragment && !equipment && (
            <FieldRow label={countLabel}>
              {countInput}
              <Text className="ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
            </FieldRow>
          )}
          <FeeRow testID="inventory-sale-fee" label="수수료" {...form.fee.row} />
        </FieldCard>
        <MemoInput testID="inventory-sale-memo" memo={form.memo} context={inventoryItemNameOf(cell.itemKey)} onChange={form.setMemo} />
        <AmountFigure value={form.net} unit="메소" testID="inventory-sale-amount" />
      </View>
    </BottomSheet>
  )
}
