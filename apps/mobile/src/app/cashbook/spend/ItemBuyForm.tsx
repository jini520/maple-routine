/**
 * 아이템 구매 폼. 종류가 나머지 둘을 정한다.
 *
 * | 종류 | 금액 칸 | 수량 | 관세 |
 * |---|---|---|---|
 * | 장비 | `구매 비용` | 없다(하나를 산다) | 있다 |
 * | 소비 · 기타 | `단가` | 단가 × 수량 | 줄 자체가 없다 |
 *
 * 금액 칸은 늘 서고 장비에서만 라벨이 바뀐다. 하나를 사는 자리에 `단가` 라고 적으면 여러 개
 * 중 한 개 값이라는 뜻이 되어 거짓이다. 줄이 하나라 상태도 `testID` 도 하나다. 큰 숫자는
 * 양쪽 다 못 치는 합계다.
 *
 * 소비·기타에 관세가 없는 것은 월드 간 거래가 안 되기 때문이다. 있을 수 없는 것을 물을 수 있게
 * 두지 않는다. 통화는 언제나 메소다. 관세를 메소로 재므로 메포 칸이 없다. 값과 저장할 기록은 웹 창과 같은
 * core `useItemBuyForm` 이 낸다.
 */
import { Pressable } from 'react-native'

import { CheckBox, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { itemKinds, spendCategoryNameOf, itemKindNameOf } from '@maple-routine/core/lib/cashbook/categories'
import { tariffOptions, useItemBuyForm } from '@maple-routine/core/features/cashbook/item-buy-form'
import { ItemPickField } from '../item-pick-field'
import { AmountInput, FieldCard, FieldRow, MemoInput, OwnerField } from '../sheet-fields'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'

export function ItemBuyForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useItemBuyForm(props.editing, { dateKey: props.dateKey, loadStoreOwnerOf: props.loadStoreOwnerOf })
  const { owner, setOwner, item, itemKind, counts, typedText, setTypedText, hasTariff, setHasTariff, memo, setMemo } = form
  const name = item.name
  const { saving, submit, remove } = useSpendSubmit(props)

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave: form.canSave,
    saving,
    onSave: () => void submit(form.draft),
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  // 수정 모드에는 되돌아갈 곳이 없다(고른 것을 못 바꾼다). 화살촉도 없다.
  useHeaderSlot(props.setHeader, {
    title: spendCategoryNameOf(props.category),
    dateKey: props.dateKey,
    todayDateKey: props.todayDateKey,
    earliestDateKey: props.earliestDateKey,
    onDateChange: props.onDateChange,
    onBack: editing ? undefined : props.onBack,
  })

  return (
    <>
      <FieldCard>
        <OwnerField
          characters={props.characters}
          accounts={props.accounts}
          selected={owner}
          onSelect={setOwner}
          testID="spend-sheet-chain"
        />

        <FieldRow label="구매 아이템" labelTestID="spend-sheet-name-label">
          <ItemPickField
            testID="spend-sheet-name"
            label="구매 아이템"
            placeholder="아이템 명"
            picked={item.picked}
            name={name}
            onPick={item.pick}
            onType={item.type}
          />
        </FieldRow>

        {/* 종류가 나머지 둘을 정한다. 세그먼트인 것은 통화와 같은 이유다. 분류가 아니라 값의
            축이다. 목록에서 고른 아이템은 종류가 정해져 있어 칸이 없고, 목록에 없는 이름을 쳤을 때만 선다. */}
        {form.showsKind && (
          <FieldRow label="종류" testID="spend-sheet-item-kind">
            <Segment size="sm"
              options={itemKinds().map((each) => each.name)}
              selected={itemKindNameOf(itemKind)}
              onSelect={form.selectItemKind}
            />
          </FieldRow>
        )}

        {/* 늘 선다. 자리가 `종류` 바로 밑이라 장비의 줄 차례가 `종류 · 구매 비용 · 관세` 가 된다. */}
        <FieldRow label={form.amountLabel}>
          <AmountInput
            testID="spend-sheet-unit-price"
            label={form.amountLabel}
            context={name === '' ? undefined : name}
            icon="meso"
            unit="메소"
            reading
            unitKey="itemBuy"
            value={typedText}
            onChange={setTypedText}
          />
          <Text
            testID="spend-sheet-unit-price-unit"
            className="ml-1.5 shrink-0 text-xs text-text-muted"
          >
            메소
          </Text>
        </FieldRow>

        {form.showsTariff && (
          /*
           * 관세도 라벨–값 줄이다. 시트에서 고르는 것은 전부 이 모양인데 관세만 큰 숫자 밑의
           * 맨몸 체크박스였다. 관세가 있는 종류(장비 · 캐시)에만 선다. 끄는 것이 아니라 줄 자체가 없다. 있는데 못 누르면
           * 왜 못 누르나 를 새로 묻게 된다.
           *
           * 더해지는 금액을 안 적는다. 큰 숫자가 그만큼 올라간다.
           */
          <FieldRow label="관세" testID="spend-sheet-tariff">
            <Segment size="sm"
              options={tariffOptions()}
              selected={hasTariff ? tariffOptions()[1] : tariffOptions()[0]}
              onSelect={(option) => setHasTariff(option !== '없음')}
            />
          </FieldRow>
        )}

        {counts && (
          // 스테퍼가 아니라 치는 칸이다. 주문서 300장을 스테퍼로 세면 300번을 누른다.
          //
          // 단위는 개다. 여기서 세는 것은 아이템이라 단위를 적을 수 있다. `기타` 는 자유 입력이라
          // 앱이 무엇을 세는지 몰라 그대로 비어 있다.
          <FieldRow label="수량">
            <AmountInput
              testID="spend-sheet-quantity"
              label="수량"
              context={name === '' ? undefined : name}
              unit="개"
              chips={COUNT_QUICK_ADDS}
              value={form.quantity.text}
              pristine={form.quantity.pristine}
              onChange={form.quantity.set}
            />
            <Text
              testID="spend-sheet-quantity-unit"
              className="ml-1.5 shrink-0 text-xs text-text-muted"
            >
              개
            </Text>
          </FieldRow>
        )}
      </FieldCard>

      <MemoInput testID="spend-sheet-memo" memo={memo} context={name === '' ? undefined : name} onChange={setMemo} />

      <Pressable
        testID="spend-sheet-store"
        role="checkbox"
        aria-label="인벤토리에 보관"
        aria-checked={form.stored}
        aria-disabled={!form.canStore}
        disabled={!form.canStore}
        onPress={form.toggleStore}
        hitSlop={8}
        className={`flex-row items-center gap-2 self-start px-1${form.canStore ? '' : ' opacity-40'}`}
      >
        <CheckBox checked={form.stored} />
        <Text className="text-xs text-text-muted">인벤토리에 보관</Text>
      </Pressable>

      <AmountFigure
        // 어디서도 못 친다. 관세를 더한 값을 바로 그린다. 더해지는 금액을 따로 안 적는 것은
        // 그대로다.
        value={form.amount}
        unit="메소"
        testID="spend-sheet-amount"
      />

    </>
  )
}
