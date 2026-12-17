/**
 * 넣은 아이템 · 기타 조각 `판매` 시트의 브라우저 판. 가계부 `아이템 판매` 와 같은 칸(장비는 판매 대금, 나머지는 단가 × 수량, 수수료)과 판 날짜를
 * 받는 시트를 연 처음 모양이다.
 *
 * 앱은 값을 core 폼 훅으로 들고 수수료 `자동` 의 등급을 저장소에서 읽는다. 브라우저 판은 빈 값으로 시작하고 등급을 `mvpGrade` 로 받는다.
 * 제목 · 칸 이름 · 합계는 앱의 폼 훅과 같은 규칙이고, 금액 칸을 눌러도 입력 카드를 열지 않는다
 */
import { useState } from 'react'

import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import { netProceedsMeso } from '@maple-routine/core/lib/cashbook/item-split'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import type { MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { SOL_ERDA_FRAGMENT_ITEM_KEY } from '@maple-routine/core/storage/inventory'

import type {
  InventoryItemBlock as AppInventoryItemBlock,
  InventorySaleSheet as AppInventorySaleSheet,
  ItemBlock as AppItemBlock,
} from '../../../src/app/inventory/InventorySaleSheet'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { AmountFigure } from '../../parts/molecules/AmountFigure'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { FeeRow } from '../../parts/organisms/FeeRow'
import { SaveRow, useSaleFee } from '../cashbook/income/form-shared'
import { AmountInput, FieldCard, FieldRow, MemoInput, SheetDateField } from '../cashbook/sheet-fields'

/** 아이템 그림의 한 변(px) */
const ITEM_ICON_PX = 26

/** 새 판매 기록의 수수료. 앱처럼 `자동` 으로 시작한다 */
const NEW_SALE_FEE = { saleFeeAuto: true, saleFeePercent: null }

function noop(): void {}

/**
 * 바꿀 수 없는 아이템 · 주인을 한 덩어리로 모은 블록. 오른쪽에 개수가 선다. 거래 내역 상세 시트도 같은 블록을 쓴다
 * @example <ItemBlock icon={icon} name="생명의 연마석" ownerLabel="메이플 ID · 월드" owner="주계정 · 스카니아" right={count} />
 */
export function ItemBlock(props: Parameters<typeof AppItemBlock>[0]): React.JSX.Element {
  const box = { width: ITEM_ICON_PX, height: ITEM_ICON_PX, flexShrink: 0 }
  return (
    <View testID="inventory-item-block" className="gap-0.5 rounded-[10px] bg-card-inset px-3 py-2">
      <View className="min-h-[30px] flex-row items-center gap-2.5">
        {props.icon === null ? <View style={box} /> : <img src={imageUri(props.icon)} alt="" aria-hidden style={{ ...box, objectFit: 'contain' }} />}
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

/**
 * 인벤토리 칸의 아이템 블록. 주인은 메이플 ID · 월드다
 * @example <InventoryItemBlock cell={cell} owner="주계정 · 스카니아" />
 */
export function InventoryItemBlock(props: Parameters<typeof AppInventoryItemBlock>[0]): React.JSX.Element {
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

/**
 * 넣은 아이템 · 기타 조각 판매 시트
 * @example <InventorySaleSheet cell={cell} owner="주계정 · 스카니아" mvpGrade="black" onClose={close} />
 */
export function InventorySaleSheet(
  props: Parameters<typeof AppInventorySaleSheet>[0] & {
    /** 주인 메이플 ID 의 MVP 등급. 수수료 `자동` 이 이 등급의 요율을 세운다 */
    readonly mvpGrade: MvpGradeKey | null
  },
): React.JSX.Element {
  const { cell } = props
  const todayDateKey = getCurrentKstDateKey(new Date(useSceneNow()))
  const fragment = cell.itemKey === SOL_ERDA_FRAGMENT_ITEM_KEY
  const equipment = cell.itemKindKey === 'equipment'
  const title = fragment ? '기타 조각 판매' : '아이템 판매'
  const priceLabel = equipment ? '판매 대금' : fragment ? '개당 가격' : '단가'
  const countLabel = fragment ? '개수' : '수량'
  const name = inventoryItemNameOf(cell.itemKey)
  const [quantityText, setQuantityText] = useState(equipment ? '1' : '')
  const [memo, setMemo] = useState('')
  // 그 메이플 ID · 월드의 캐릭터 하나로 등급을 찾는다. 등급은 메이플 ID 단위라 어느 캐릭터든 같다
  const fee = useSaleFee(NEW_SALE_FEE, cell.faceOcid, props.mvpGrade)
  const priceText = ''
  const quantity = equipment ? 1 : mesoValueOf(quantityText)
  const gross = equipment ? mesoValueOf(priceText) : mesoValueOf(priceText) * quantity
  const net = fee.percent === null ? gross : netProceedsMeso(gross, fee.percent)
  const canSave = gross > 0 && quantity > 0 && quantity <= cell.count

  const priceInput = (
    <Pressable testID="inventory-sale-price" role="button" aria-label={priceLabel} onPress={noop} className="h-5 flex-1">
      <Text className="text-right text-sm font-semibold text-text" style={TABULAR_NUMS}>
        {mesoValueOf(priceText).toLocaleString()}
      </Text>
    </Pressable>
  )
  const countInput = (
    <AmountInput
      testID="inventory-sale-quantity"
      label={countLabel}
      context={name}
      unit="개"
      chips={COUNT_QUICK_ADDS}
      value={quantityText}
      onChange={setQuantityText}
    />
  )

  return (
    <BottomSheet
      testId="inventory-sale-sheet"
      label={title}
      onClose={props.onClose}
      header={
        <View className="flex-row items-center justify-between gap-2">
          <Text className="shrink text-base font-bold text-text">{title}</Text>
          <SheetDateField dateKey={todayDateKey} testID="inventory-sale-date" />
        </View>
      }
      footer={<SaveRow editing={false} canSave={canSave} saving={false} onSave={noop} />}
    >
      <View className="gap-3 px-4">
        <FieldCard>
          <InventoryItemBlock
            cell={cell}
            owner={props.owner}
            // 장비는 늘 하나라 남은 개수를 적지 않는다
            right={
              equipment ? undefined : (
                <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>{`${cell.count.toLocaleString()}개`}</Text>
              )
            }
          >
            {fragment && (
              <>
                <View className="min-h-7 flex-row items-center gap-3">
                  <Text className="shrink-0 text-xs text-text-muted">{priceLabel}</Text>
                  {priceInput}
                  <Text className="-ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
                </View>
                <View className="min-h-7 flex-row items-center gap-3">
                  <Text className="shrink-0 text-xs text-text-muted">{countLabel}</Text>
                  {countInput}
                  <Text className="-ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
                </View>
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
          <FeeRow testID="inventory-sale-fee" label="수수료" {...fee.row} />
        </FieldCard>
        <MemoInput testID="inventory-sale-memo" memo={memo} context={name} onChange={setMemo} />
        <AmountFigure value={net} unit="메소" testID="inventory-sale-amount" />
      </View>
    </BottomSheet>
  )
}
