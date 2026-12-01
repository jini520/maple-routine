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
 * 두지 않는다. 통화는 언제나 메소다. 관세를 메소로 재므로 메포 칸이 없다.
 */
import { useEffect, useState } from 'react'
import { Pressable } from 'react-native'

import { CheckBox, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { mesoTextOf, mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { spendTariffPercent, withTariffMeso } from '@maple-routine/core/lib/cashbook/spend-catalog'
import {
  countsQuantity,
  hasTariff as kindHasTariff,
  itemKinds,
  spendCategoryNameOf,
  itemKindNameOf,
  type ItemKindKey,
} from '@maple-routine/core/lib/cashbook/categories'
import { ownerFieldsOf, ownerValueOf } from '@maple-routine/core/features/cashbook/owner-value'
import { ItemPickField } from '../item-pick-field'
import { useItemPick } from '@maple-routine/core/features/cashbook/use-item-pick'
import { AmountInput, FieldCard, FieldRow, MemoInput, OwnerField } from '../sheet-fields'
import { useCountField } from '@maple-routine/core/features/cashbook/use-count-field'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'
import { useSpendSubmit } from '../../../hooks/useSpendSubmit'

/**
 * 관세 조각 둘. **`없음` 이 첫 조각이고 기본값**이다.
 *
 * 요율은 `spendTariffPercent()` **하나에서 나온다**. 여기 숫자를 적으면 참조표가 바뀌는 날
 * 글자와 셈이 갈린다.
 */
function tariffOptions(): readonly [string, string] {
  return ['없음', `${spendTariffPercent()}%`]
}

export function ItemBuyForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  /** 고른 캐릭터나 메이플 ID(`ownerValueOf`). 새 기록은 빈 채로 열린다. */
  const [owner, setOwner] = useState<string | null>(ownerValueOf(props.editing))
  const { text: quantityText, pristine: quantityPristine, set: setQuantityText, reset: resetQuantity } =
    useCountField(props.editing?.quantity)
  /**
   * 친 값을 되짚는 복원. `단가 = (저장된 총액 − 관세분) ÷ 수량`.
   *
   * 총액을 그대로 친 값으로 삼으면 시트가 그 위에 관세를 또 물린다. 나눗셈은 언제나
   * 나누어떨어진다. 저장된 총액이 `단가 × 수량 (+ 관세분)` 으로 만들어진 값이라서다.
   */
  const [typedText, setTypedText] = useState(() => {
    if (props.editing === undefined) return ''
    const count = props.editing.quantity ?? 1
    const total = props.editing.mesoAmount ?? 0
    return mesoTextOf(Math.round((total - (props.editing.tariffMeso ?? 0)) / count))
  })
  const [hasTariff, setHasTariff] = useState(props.editing?.tariffMeso != null)
  const [memo, setMemo] = useState(props.editing?.memo ?? '')
  /** `null` 은 종류 칸이 생기기 전 행이고 장비다. */
  const [itemKind, setItemKind] = useState<ItemKindKey>(
    props.editing?.itemKind ?? itemKinds()[0]?.key ?? 'equipment',
  )
  const { saving, submit, remove } = useSpendSubmit(props)
  // 목록에서 고르면 그 아이템의 종류로 바꾼다. 종류를 바꿀 때처럼 수량은 1 로, 관세는 꺼진다.
  const item = useItemPick(props.editing, (kind) => {
    if (kind === itemKind) return
    setItemKind(kind)
    resetQuantity()
    setHasTariff(false)
  })
  const name = item.name
  /** 구매 캐릭터의 메이플 ID · 월드를 찾는 함수. 못 찾으면 보관 체크가 안 선다. */
  const [storeOwnerOf, setStoreOwnerOf] = useState<((ocid: string) => { accountId: string; worldKey: string } | null) | null>(null)
  const [store, setStore] = useState(props.editing?.inventoryItemId !== undefined)
  const { loadStoreOwnerOf } = props
  useEffect(() => {
    void loadStoreOwnerOf?.().then((ownerOf) => setStoreOwnerOf(() => ownerOf), () => undefined)
  }, [loadStoreOwnerOf])
  const ownerOcid = ownerFieldsOf(owner).ocid
  // 인벤토리는 목록에 있는 아이템만 받는다. 직접 친 이름은 보관할 수 없다.
  const storeOwner = item.picked !== null && ownerOcid !== null && storeOwnerOf !== null ? storeOwnerOf(ownerOcid) : null
  // 체크는 늘 서고, 보관할 수 없는 동안은 꺼진 채 눌리지 않는다.
  const stored = store && storeOwner !== null

  const typed = mesoValueOf(typedText)
  const quantity = mesoValueOf(quantityText)
  /** **곱할 것이 있는가**. 장비는 하나를 사므로 없다(2). */
  const counts = countsQuantity(itemKind)
  /** 관세를 얹기 **전**의 값. 곱할 것이 없으면 친 값 그대로다. */
  const subtotal = counts ? typed * quantity : typed
  // 관세는 친 숫자를 안 바꾼다. 아래에 한 줄로 더한다. 금액 자체를 고치면 껐다 켰다 할 때
  // 8.5억 → 9.35억 → 10.28억 으로 부푼다.
  const tariffed = withTariffMeso(subtotal)
  const amount = hasTariff ? tariffed.mesoAmount : subtotal
  const canSave = owner !== null && subtotal > 0

  /**
   * 종류를 바꾸는 자리. 수량은 1 로, 관세는 꺼진다.
   *
   * 관세를 안 끄면 화면에 없는 값이 저장된다(소비·기타에는 그 체크가 아예 없다). 친 금액은
   * 남긴다. 수량이 1 이면 장비의 금액과 소비의 단가가 같은 값이라 거짓이 되지 않는다.
   */
  function selectItemKind(name: string): void {
    const next = itemKinds().find((each) => each.name === name)?.key
    if (next === undefined) return
    setItemKind(next)
    resetQuantity()
    setHasTariff(false)
  }

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave,
    saving,
    onSave: () =>
      void submit({
        ...ownerFieldsOf(owner),
        spentOn: props.dateKey,
        category: 'item_purchase',
        ...item.fields,
        formItemKeys: null,
        itemKind,
        levelFrom: null,
        levelTo: null,
        // 수량은 **곱할 것이 있을 때만** 실린다. 그 `null` 이 곧 **곱하지 않은 행** 이라는 사실이다.
        quantity: counts ? quantity : null,
        mesoAmount: amount,
        // 총액과 그 몫을 둘 다 박는다. 집계는 총액 한 칸만 본다.
        tariffMeso: hasTariff ? tariffed.tariffMeso : null,
        pointAmount: null,
        pointPer100mMeso: null,
        cashAmount: null,
        hexa: null,
        inventoryStore: stored && storeOwner !== null ? storeOwner : undefined,
        memo,
      }),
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
        {item.picked === null && name !== '' && (
          <FieldRow label="종류" testID="spend-sheet-item-kind">
            <Segment size="sm"
              options={itemKinds().map((each) => each.name)}
              selected={itemKindNameOf(itemKind)}
              onSelect={selectItemKind}
            />
          </FieldRow>
        )}

        {/* 늘 선다. 자리가 `종류` 바로 밑이라 장비의 줄 차례가 `종류 · 구매 비용 · 관세` 가 된다. */}
        <FieldRow label={counts ? '단가' : '구매 비용'}>
          <AmountInput
            testID="spend-sheet-unit-price"
            label={counts ? '단가' : '구매 비용'}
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

        {kindHasTariff(itemKind) && (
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
              value={quantityText}
              pristine={quantityPristine}
              onChange={setQuantityText}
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
        aria-checked={stored}
        aria-disabled={storeOwner === null}
        disabled={storeOwner === null}
        onPress={() => setStore((current) => !current)}
        hitSlop={8}
        className={`flex-row items-center gap-2 self-start px-1${storeOwner === null ? ' opacity-40' : ''}`}
      >
        <CheckBox checked={stored} />
        <Text className="text-xs text-text-muted">인벤토리에 보관</Text>
      </Pressable>

      <AmountFigure
        // 어디서도 못 친다. 관세를 더한 값을 바로 그린다. 더해지는 금액을 따로 안 적는 것은
        // 그대로다.
        value={amount}
        unit="메소"
        testID="spend-sheet-amount"
      />

    </>
  )
}
