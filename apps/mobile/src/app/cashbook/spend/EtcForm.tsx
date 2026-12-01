/**
 * 기타 폼. 다른 분류에 안 드는 지출.
 *
 * 캐시는 여기서만 산다. 통화도 여기서만 고른다. 그리고 금액 × 수량이다.
 *
 * 합계는 언제나 메소다. 캐시만 예외인데 환산을 안 하므로 그 축에 얹을 값이 없고 그대로 원 으로
 * 적는다.
 */
import { useState } from 'react'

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
import { CASH_QUICK_ADDS, POINT_AMOUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { spendCategoryNameOf } from '@maple-routine/core/lib/cashbook/categories'
import { mesoMarketFeeOf, spentPointToMeso } from '@maple-routine/core/lib/cashbook/spend-catalog'
import { ownerFieldsOf, ownerValueOf } from '../character-options'
import { AmountInput, FieldCard, FieldRow, OwnerField, TextField } from '../sheet-fields'
import { useCountField } from '../use-count-field'
import { RateRow, type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'
import { useSpendSubmit } from '../../../hooks/useSpendSubmit'

export function EtcForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  /** 고른 캐릭터나 메이플 ID(`ownerValueOf`). 새 기록은 빈 채로 열린다. */
  const [owner, setOwner] = useState<string | null>(ownerValueOf(props.editing))
  const [name, setName] = useState(props.editing?.item ?? '')
  const { text: quantityText, pristine: quantityPristine, set: setQuantityText } = useCountField(
    props.editing?.quantity,
  )
  /** 친 값을 **되짚는다**. `단가 = 저장된 총액 ÷ 수량`. */
  const [typedText, setTypedText] = useState(() => {
    if (props.editing === undefined) return ''
    const count = props.editing.quantity ?? 1
    const total =
      props.editing.mesoAmount ?? props.editing.pointAmount ?? props.editing.cashAmount ?? 0
    return mesoTextOf(Math.round(total / count))
  })
  /** 수정으로 열 때는 **찬 칸이 통화를 되짚는다**. 캐시 칸이 차 있으면 캐시로 열려야 한다. */
  const [currency, setCurrency] = useState<FreeCurrency>(
    props.editing?.cashAmount != null
      ? 'cash'
      : props.editing?.pointAmount != null
        ? 'point'
        : 'meso',
  )
  // 마지막으로 쓴 값으로 시작한다. 필수 칸이 매번 비어 있으면 입력이 막힌다. 고칠 때는 그
  // 행의 시세가 먼저다.
  const [rateText, setRateText] = useState(() => {
    const rate = props.editing?.pointPer100mMeso ?? props.lastPointRate
    return rate === null || rate === undefined ? '' : String(rate)
  })
  const { saving, submit, remove } = useSpendSubmit(props)

  const typed = mesoValueOf(typedText)
  const quantity = mesoValueOf(quantityText)
  const usesPoint = currency === 'point'
  const typedRate = Number(rateText)
  const rate = usesPoint && rateText !== '' && Number.isFinite(typedRate) ? typedRate : null
  /** **언제나 곱한다**. 금액 × 수량. */
  const amount = typed * quantity
  // 캐시는 **환산하지 않는다**. 그래서 메소 축 합계에 안 든다.
  const pointMeso = spentPointToMeso(amount, rate ?? 0, mesoMarketFeeOf(props.editing?.mesoMarketFeePercent))
  const totalMeso = currency === 'cash' ? 0 : usesPoint ? pointMeso : amount
  // 메포를 쓰는데 시세가 없으면 **막는다**. 저장하면 영영 메소로 표시할 수 없는 행이 된다.
  const blocked = usesPoint && (rate === null || rate <= 0)
  const canSave = owner !== null && amount > 0 && !blocked

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave,
    saving,
    onSave: () =>
      void submit({
        ...ownerFieldsOf(owner),
        spentOn: props.dateKey,
        category: 'etc',
        item: name.trim() === '' ? null : name.trim(),
        itemKey: null,
        formItemKeys: null,
        itemKind: null,
        levelFrom: null,
        levelTo: null,
        quantity,
        mesoAmount: currency === 'meso' ? amount : null,
        tariffMeso: null,
        pointAmount: currency === 'point' ? amount : null,
        pointPer100mMeso: currency === 'point' ? rate : null,
        cashAmount: currency === 'cash' ? amount : null,
        hexa: null,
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

        <FieldRow label="내용" labelTestID="spend-sheet-name-label">
          <TextField
            testID="spend-sheet-name"
            label="내용"
            placeholder="내용"
            value={name}
            onChange={setName}
          />
        </FieldRow>

        {/* 통화는 분류가 아니라 금액의 축이라 세그먼트다. */}
        <FieldRow label="통화">
          <Segment size="sm"
            options={FREE_CURRENCY_LABELS}
            selected={labelOfCurrency(currency)}
            onSelect={(label) => setCurrency(currencyOfLabel(label))}
          />
        </FieldRow>

        {/* **통화 밑**이다. 무엇으로 내는지를 정한 다음에 얼마인지를 친다. */}
        <FieldRow label="금액">
          <AmountInput
            testID="spend-sheet-unit-price"
            label="금액"
            context={name === '' ? undefined : name}
            icon={currency === 'meso' ? 'meso' : undefined}
            unit={unitOfCurrency(currency)}
            reading={currency === 'meso'}
            chips={currency === 'cash' ? CASH_QUICK_ADDS : currency === 'point' ? POINT_AMOUNT_QUICK_ADDS : undefined}
            value={typedText}
            onChange={setTypedText}
          />
          {/* 통화를 고르는 자리라 숫자만 있으면 무엇으로 낸 것인지 줄에서 사라진다. 큰 숫자가
              이미 하는 일을 이 줄도 한다. */}
          <Text
            testID="spend-sheet-unit-price-unit"
            className="ml-1.5 shrink-0 text-xs text-text-muted"
          >
            {labelOfCurrency(currency)}
          </Text>
        </FieldRow>

        {/* 스테퍼가 아니라 치는 칸이다. 수량이 크면 스테퍼는 여러 번 눌러야 한다. 단위는 자유 입력이라
            무엇을 세는지 몰라 안 적는다. `chips` 를 안 주면 메소 칩이 서므로 빈 배열을 넘긴다. */}
        <FieldRow label="수량">
          <AmountInput
            testID="spend-sheet-quantity"
            label="수량"
            context={name === '' ? undefined : name}
            chips={[]}
            value={quantityText}
            pristine={quantityPristine}
            onChange={setQuantityText}
          />
        </FieldRow>

        {usesPoint && <RateRow value={rateText} onChange={setRateText} valid={rate !== null} />}
      </FieldCard>

      <AmountFigure
        value={currency === 'cash' ? amount : totalMeso}
        unit={currency === 'cash' ? '원' : '메소'}
        testID="spend-sheet-amount"
      />

    </>
  )
}
