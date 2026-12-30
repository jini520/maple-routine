/**
 * 아이템 판매 폼의 브라우저 판. 캐릭터 · 판매 아이템 · 판매 대금이나 단가 · 수량 · 수수료 칸, 메모, 수수료를 뗀 합계를 그린다.
 *
 * 앱은 값을 core 폼 훅으로 들고, 아이템 · 금액 · 수량 · 메모 칸을 누르면 입력 카드를 연다. 브라우저 판은 고칠 기록의 값으로 시작해
 * 캐릭터 · 종류 · 수수료만 바꾸고 카드를 열지 않는다. 아이템 고르기 · 합계는 앱과 같은 core 함수로 낸다
 */
import { useState } from 'react'

import { useCountField } from '@maple-routine/core/features/cashbook/use-count-field'
import { useItemPick } from '@maple-routine/core/features/cashbook/use-item-pick'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { countsQuantity, itemKindNameOf, itemKinds, type ItemKindKey } from '@maple-routine/core/lib/cashbook/categories'
import { netProceedsMeso } from '@maple-routine/core/lib/cashbook/item-split'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'

import { characterDecorOf, requiredCharacterOptions } from '../../../../src/app/cashbook/character-options'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { Pressable } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { AmountFigure } from '../../../parts/molecules/AmountFigure'
import { Segment } from '../../../parts/molecules/Segment'
import { FeeRow } from '../../../parts/organisms/FeeRow'
import { ItemPickField } from '../item-pick-field'
import { AmountInput, FieldCard, FieldRow, MemoInput, SelectRow } from '../sheet-fields'
import { useSaleFee, type IncomeFormProps } from './form-shared'

function noop(): void {}

/**
 * 경매장에서 판 아이템 기록의 폼
 * @example <ItemSaleForm dateKey="2026-11-26" characters={characters} editing={record} mvpGrade="black" />
 */
export function ItemSaleForm(props: IncomeFormProps): React.JSX.Element {
  const record = props.editing
  const [ocid, setOcid] = useState<string | null>(record.ocid)
  const characterPlaceholder = useCharacterPlaceholder(props.characters.length)
  const [itemKind, setItemKind] = useState<ItemKindKey>(record.itemKind ?? itemKinds()[0]?.key ?? 'equipment')
  const quantity = useCountField(record.quantity)
  const fee = useSaleFee(record, ocid, props.mvpGrade)
  const item = useItemPick(record, (kind) => {
    if (kind === itemKind) return
    setItemKind(kind)
    quantity.reset()
  })
  const name = item.name
  const counts = countsQuantity(itemKind)
  const amountLabel = counts ? '단가' : '판매 대금'
  // 행에는 수수료를 뗀 합계가 남아, 뗀 몫을 되돌리고 수량으로 나눠야 친 값이 된다
  const typed = Math.round(((record.mesoAmount ?? 0) + (record.saleFeeMeso ?? 0)) / (record.quantity ?? 1))
  const gross = counts ? typed * mesoValueOf(quantity.text) : typed
  const net = fee.percent === null ? gross : netProceedsMeso(gross, fee.percent)

  function selectItemKind(kindName: string): void {
    const next = itemKinds().find((each) => each.name === kindName)?.key
    if (next === undefined) return
    setItemKind(next)
    quantity.reset()
  }

  return (
    <>
      <FieldCard>
        <SelectRow
          testID="income-sheet-chain"
          label="캐릭터"
          placeholder={characterPlaceholder}
          options={requiredCharacterOptions(props.characters)}
          selected={ocid}
          onSelect={setOcid}
          decorOf={characterDecorOf(props.characters)}
        />

        <FieldRow label="판매 아이템" labelTestID="income-sheet-name-label">
          <ItemPickField
            testID="income-sheet-name"
            label="판매 아이템"
            placeholder="아이템 명"
            picked={item.picked}
            name={name}
            onPick={item.pick}
            onType={item.type}
          />
        </FieldRow>

        {item.picked === null && name !== '' && (
          <FieldRow label="종류" testID="income-sheet-item-kind">
            <Segment
              size="sm"
              options={itemKinds().map((each) => each.name)}
              selected={itemKindNameOf(itemKind)}
              onSelect={selectItemKind}
            />
          </FieldRow>
        )}

        <FieldRow label={amountLabel}>
          <Pressable testID="income-sheet-gross" role="button" aria-label={amountLabel} onPress={noop} className="h-5 flex-1">
            <Text className={`text-right text-sm ${typed === 0 ? 'text-text-disabled' : 'font-semibold text-text'}`} style={TABULAR_NUMS}>
              {typed.toLocaleString()}
            </Text>
          </Pressable>
          <Text testID="income-sheet-gross-unit" className="ml-1.5 shrink-0 text-xs text-text-muted">
            메소
          </Text>
        </FieldRow>

        {counts && (
          <FieldRow label="수량">
            <AmountInput
              testID="income-sheet-quantity"
              label="수량"
              context={name === '' ? undefined : name}
              unit="개"
              chips={COUNT_QUICK_ADDS}
              value={quantity.text}
              pristine={quantity.pristine}
              onChange={quantity.set}
            />
            <Text className="ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
          </FieldRow>
        )}

        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <MemoInput testID="income-sheet-memo" memo={record.memo ?? ''} context={name === '' ? undefined : name} onChange={noop} />

      <AmountFigure value={net} unit="메소" testID="income-sheet-amount" />
    </>
  )
}
