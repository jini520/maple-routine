/**
 * 아이템 판매 폼. 경매장에서 판 것.
 *
 * 수수료를 뗀다. 경매장이 3% 또는 5% 를 가져가므로 판 값과 번 돈이 다르다. 그래서
 * 치는 자리가 큰 숫자가 아니라 금액 줄이고, 큰 숫자는 못 치는 합계가 된다.
 *
 * 종류가 금액 칸과 수량을 정한다. 아이템 구매와 같은 표이고 수수료는 모든 종류에 선다.
 *
 * | 종류 | 금액 칸 | 수량 |
 * |---|---|---|
 * | 장비 | `판매 대금` | 없다(하나를 판다) |
 * | 소비 · 기타 | `단가` | 단가 × 수량 |
 *
 * 상태가 이 컴포넌트에 매여 있으므로 다른 분류로 옮기면 함께 사라진다.
 */

import { CellButton, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { characterDecorOf, requiredCharacterOptions } from '../character-options'
import { itemKindNameOf, itemKinds } from '@maple-routine/core/lib/cashbook/categories'
import { ItemPickField } from '../item-pick-field'
import { useItemSaleForm } from '@maple-routine/core/features/cashbook/item-sale-form'
import { AmountInput, FieldCard, FieldRow, MemoInput, SelectRow } from '../sheet-fields'
import { type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { acceptMesoText, settleMesoText } from '@maple-routine/core/lib/meso-input/meso-pad'

export function ItemSaleForm(props: IncomeFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useItemSaleForm(props.editing, props.dateKey)
  const { item, typedText, amountLabel } = form
  const name = item.name
  const { saving, removing, submit, remove } = useSheetSubmit(props)
  const characterPlaceholder = useCharacterPlaceholder(props.characters.length)

  useSaveSlot(props.setSave, {
    editing,
    canSave: form.canSave,
    saving,
    removing,
    onSave: () => void submit(form.draft),
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  return (
    <>
      <FieldCard>
        <SelectRow
          testID="income-sheet-chain"
          label="캐릭터"
          placeholder={characterPlaceholder}
          options={requiredCharacterOptions(props.characters)}
          selected={form.ocid}
          onSelect={form.setOcid}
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

        {/* 목록에서 고른 아이템은 종류가 정해져 있어 칸이 없고, 목록에 없는 이름을 쳤을 때만 선다. */}
        {form.showsKind && (
          <FieldRow label="종류" testID="income-sheet-item-kind">
            <Segment size="sm"
              options={itemKinds().map((each) => each.name)}
              selected={itemKindNameOf(form.itemKind)}
              onSelect={form.selectItemKind}
            />
          </FieldRow>
        )}

        {/* 치는 자리는 여기다. 큰 숫자는 합계라 못 친다. 이름 아래에 서는 것은 계산 차례
            그대로이기 때문이다. 무엇을 · 얼마에 · 몇 개 · 몇 % 떼고 → 합계. */}
        <FieldRow label={amountLabel}>
          <CellButton
            testID="income-sheet-gross"
            role="button"
            aria-label={amountLabel}
            onPress={() =>
              openInputCard({
                label: amountLabel,
                context: name === '' ? undefined : name,
                icon: 'meso',
                unit: '메소',
                reading: true,
                unitKey: 'itemSale',
                chips: MESO_QUICK_ADDS,
                value: typedText,
                onConfirm: (next) => form.setTypedText(settleMesoText(acceptMesoText(typedText, next))),
              })
            }
            className="h-5 flex-1"
          >
            <Text
              className={`text-right text-sm ${
                typedText === '' ? 'text-text-disabled' : 'font-semibold text-text'
              }`}
              style={TABULAR_NUMS}
            >
              {typedText === '' ? '0' : mesoValueOf(typedText).toLocaleString()}
            </Text>
          </CellButton>
          {/* 큰 숫자는 수수료를 뗀 합계라 이 줄과 축이 같은지 헷갈린다. 둘 다 메소라는 것을
              여기서 말한다. */}
          <Text
            testID="income-sheet-gross-unit"
            className="ml-1.5 shrink-0 text-xs text-text-muted"
          >
            메소
          </Text>
        </FieldRow>

        {form.counts && (
          // 스테퍼가 아니라 치는 칸이다. 아이템 구매의 수량 칸과 같은 모양이다.
          <FieldRow label="수량">
            <AmountInput
              testID="income-sheet-quantity"
              label="수량"
              context={name === '' ? undefined : name}
              unit="개"
              chips={COUNT_QUICK_ADDS}
              value={form.quantity.text}
              pristine={form.quantity.pristine}
              onChange={form.quantity.set}
            />
            <Text className="ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
          </FieldRow>
        )}

        <FeeRow testID="income-sheet-fee" label="수수료" {...form.fee.row} />
      </FieldCard>

      <MemoInput testID="income-sheet-memo" memo={form.memo} context={name === '' ? undefined : name} onChange={form.setMemo} />

      <AmountFigure
        // 아이템 판매의 큰 숫자는 합계다. 수수료를 뗀 값이고 앱이 세므로 못 친다.
        value={form.net}
        unit="메소"
        testID="income-sheet-amount"
      />

    </>
  )
}
