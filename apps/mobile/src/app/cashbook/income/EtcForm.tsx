/**
 * 기타 폼. 다른 분류에 안 드는 수입.
 *
 * 통화가 서는 자리는 여기 하나다. 아이템 판매는 경매장이라 메소이고 사냥도 메소다. 분류가 이미
 * 아는 것을 다시 묻지 않는다. 이벤트 보상이 메포·캐시로도 들어오므로 이 분류만 축이 갈린다.
 *
 * 금액 × 수량이다. 줄 차례가 지출 기타와 같아서 한쪽을 고칠 때 다른 쪽이 눈에 들어온다. 큰
 * 숫자는 그 곱을 **메소 축으로 옮긴 값**이고 못 친다. 캐시만 환산 밖이다.
 */
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { mesoTextOf, mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { Segment } from '../../../components/molecules/Segment/Segment'
import {
  FREE_CURRENCY_LABELS,
  currencyOfLabel,
  labelOfCurrency,
  unitOfCurrency,
  type FreeCurrency,
} from '@maple-routine/core/lib/cashbook/free-currency'
import { pointToMeso } from '@maple-routine/core/lib/cashbook/spend-catalog'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { ownerFieldsOf, ownerValueOf } from '../character-options'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow, OwnerField, TextField } from '../sheet-fields'
import { useCountField } from '../use-count-field'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { POINT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { useSheetSubmit } from '../../../hooks/useSheetSubmit'

export function EtcForm(
  props: IncomeFormProps & {
    /** 마지막으로 쓴 메소마켓 시세. 메포로 적을 때의 기본값이다. */
    lastPointRate: number | null
  },
): React.JSX.Element {
  const editing = props.editing !== undefined
  /** 고른 캐릭터나 메이플 ID(`ownerValueOf`). 새 기록은 빈 채로 열린다. */
  const [owner, setOwner] = useState<string | null>(ownerValueOf(props.editing))
  const [name, setName] = useState(props.editing?.item ?? '')
  const { text: quantityText, pristine: quantityPristine, set: setQuantityText } = useCountField(
    props.editing?.quantity,
  )
  /**
   * 친 값을 **되짚는다**. `금액 = 저장된 총액 ÷ 수량`.
   *
   * `quantity` 가 없던 시절의 행은 `null` 이라 수량 1 로 열리고, 그 행은 총액이 곧 금액이다.
   */
  const [typedText, setTypedText] = useState(() => {
    if (props.editing === undefined) return ''
    const count = props.editing.quantity ?? 1
    const total =
      props.editing.mesoAmount ?? props.editing.pointAmount ?? props.editing.cashAmount ?? 0
    return mesoTextOf(Math.round(total / count))
  })
  /**
   * 수정으로 열 때는 **찬 칸이 통화를 되짚는다**(지출 시트와 같은 방식). 캐시 칸이 차 있으면
   * 캐시로 열려야 그 값이 안 사라진다.
   */
  const [currency, setCurrency] = useState<FreeCurrency>(
    props.editing?.cashAmount !== undefined && props.editing.cashAmount !== null
      ? 'cash'
      : props.editing?.pointAmount !== undefined && props.editing.pointAmount !== null
        ? 'point'
        : 'meso',
  )
  /** 메포로 적을 때만 쓰는 시세. 글자로 든다(지출 시트와 같다: 지우는 중간 상태가 있다). */
  const [rateText, setRateText] = useState(
    (props.editing?.pointPer100mMeso ?? props.lastPointRate)?.toString() ?? '',
  )
  const { saving, submit, remove } = useSheetSubmit(props)

  const typed = mesoValueOf(typedText)
  const quantity = mesoValueOf(quantityText)
  const usesPoint = currency === 'point'
  const rate = /^\d+$/.test(rateText) && Number(rateText) > 0 ? Number(rateText) : null
  /** **언제나 곱한다**. 금액 × 수량. 지출 기타와 같은 식이다. */
  const amount = typed * quantity
  /**
   * 큰 숫자에 서는 값. **메소 축**이다. 메포는 시세로 환산하고 메소는 그대로다.
   *
   * 캐시는 여기 안 든다. 환산하지 않으므로 친 값이 그대로 서고 단위도 `원` 이다.
   *
   * 집계(`incomeMesoOf`)가 처음부터 같은 식으로 세고 있었다. 시트만 친 메포를 그대로 그려서
   * 같은 기록이 두 자리에서 다른 수로 보였다.
   */
  const totalMeso = usesPoint ? pointToMeso(amount, rate ?? 0) : amount
  /** 저장할 수 있는 상태인가. 붙일 곳을 골라야 하고, 메포로 적으면 시세가 있어야 한다. */
  const canSave = owner !== null && amount > 0 && (!usesPoint || rate !== null)

  useSaveSlot(props.setSave, {
    editing,
    canSave,
    saving,
    onSave: () =>
      void submit({
        ...ownerFieldsOf(owner),
        earnedOn: props.dateKey,
        category: 'etc',
        item: name.trim() === '' ? null : name.trim(),
        // 직접 친 이름이라 가리킬 key 가 없다.
        itemKey: null,
        // 통화가 갈리는 분류에서는 **고른 통화의 칸에만** 담는다.
        mesoAmount: currency === 'meso' ? amount : null,
        saleFeePercent: null,
        saleFeeMeso: null,
        saleFeeAuto: false,
        pointAmount: currency === 'point' ? amount : null,
        pointPer100mMeso: currency === 'point' ? rate : null,
        cashAmount: currency === 'cash' ? amount : null,
        // 곱한 총액만 남기면 수정으로 다시 열 때 되짚을 길이 없다.
        quantity,
        hunt: null,
        itemKind: null,
      }),
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  return (
    <>
      <FieldCard>
        <OwnerField
          characters={props.characters}
          accounts={props.accounts}
          selected={owner}
          onSelect={setOwner}
          testID="income-sheet-chain"
        />

        <FieldRow label="내용" labelTestID="income-sheet-name-label">
          <TextField
            testID="income-sheet-name"
            label="내용"
            placeholder="내용"
            value={name}
            onChange={setName}
          />
        </FieldRow>

        {/* 통화는 분류가 아니라 금액의 축이라 세그먼트다. 지출 시트의 그 줄과 같은 모양·같은
            자리다. */}
        <View
          testID="income-sheet-currency"
          className={FIELD_CELL_CLASS}
        >
          <Text className="shrink-0 text-xs text-text-muted">통화</Text>
          <View className="flex-1 flex-row items-center justify-end">
            <Segment size="sm"
              options={FREE_CURRENCY_LABELS}
              selected={labelOfCurrency(currency)}
              onSelect={(label) => setCurrency(currencyOfLabel(label))}
            />
          </View>
        </View>

        {/* **통화 밑**이다. 무엇으로 받았는지를 정한 다음에 얼마인지를 친다(지출 시트와 같은 차례). */}
        <FieldRow label="금액">
          <AmountInput
            testID="income-sheet-unit-price"
            label="금액"
            context={name === '' ? undefined : name}
            icon={currency === 'meso' ? 'meso' : undefined}
            unit={unitOfCurrency(currency)}
            reading={currency === 'meso'}
            value={typedText}
            onChange={setTypedText}
          />
          {/* 숫자만 있으면 무엇으로 받은 것인지 줄에서 사라진다. 이 줄이 묻는 것은 얼마인가 라
              라벨이 아니라 단위다. 캐시는 `원` 이고 큰 숫자와 같은 말이 된다. */}
          <Text
            testID="income-sheet-unit-price-unit"
            className="ml-1.5 shrink-0 text-xs text-text-muted"
          >
            {unitOfCurrency(currency)}
          </Text>
        </FieldRow>

        {/* 스테퍼가 아니라 치는 칸이다. 수량이 크면 스테퍼는 여러 번 눌러야 한다. 단위는 자유 입력이라
            무엇을 세는지 몰라 안 적는다. `chips` 를 안 주면 메소 칩이 서므로 빈 배열을 넘긴다. */}
        <FieldRow label="수량">
          <AmountInput
            testID="income-sheet-quantity"
            label="수량"
            context={name === '' ? undefined : name}
            chips={[]}
            value={quantityText}
            pristine={quantityPristine}
            onChange={setQuantityText}
          />
        </FieldRow>

        {usesPoint && (
          // 메포를 메소 축으로 옮기는 값. **1억 메소당 메포**다.
          <View className={FIELD_CELL_CLASS}>
            <Text className="shrink-0 text-xs text-text-muted">
              시세 · 1억당
              <Text testID="income-sheet-required" className="text-error-ink">
                {' *'}
              </Text>
            </Text>
            <View className="flex-1 flex-row items-center justify-end">
              <Pressable
                testID="income-sheet-rate"
                role="button"
                aria-label="시세 · 1억당"
                onPress={() =>
                  openInputCard({
                    label: '시세 · 1억당',
                    context: '메소마켓에서 1억 메소를 사는 메포',
                    required: true,
                    unit: '메포',
                    chips: POINT_QUICK_ADDS,
                    placeholder: '메소마켓 시세',
                    value: rateText,
                    onConfirm: setRateText,
                  })
                }
                className="h-5 flex-1"
              >
                <Text
                  className={`text-right text-sm ${
                    rateText === '' ? 'text-text-disabled' : rate !== null ? 'font-semibold text-text' : 'font-semibold text-error-ink'
                  }`}
                  style={TABULAR_NUMS}
                >
                  {rateText === '' ? '메소마켓 시세' : mesoValueOf(rateText).toLocaleString()}
                </Text>
              </Pressable>
              <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메포</Text>
            </View>
          </View>
        )}
      </FieldCard>

      <AmountFigure
        // **합계이고 못 친다**. 사람이 치는 것은 금액 한 개 값이지 합계가 아니다.
        value={currency === 'cash' ? amount : totalMeso}
        // 환산한 값이 서므로 단위도 메소다. 캐시만 환산 밖이라 친 값과 `원` 이 그대로 남는다.
        unit={currency === 'cash' ? unitOfCurrency(currency) : '메소'}
        testID="income-sheet-amount"
      />

    </>
  )
}
