/**
 * 기타 폼. 다른 분류에 안 드는 지출.
 *
 * 캐시는 여기서만 산다. 통화도 여기서만 고른다. 그리고 금액 × 수량이다.
 *
 * 합계는 언제나 메소다. 캐시만 예외인데 환산을 안 하므로 그 축에 얹을 값이 없고 그대로 원 으로
 * 적는다. 값과 저장할 기록은 웹 창과 같은 core `useEtcSpendForm` 이 낸다.
 */
import { Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { Segment } from '../../../components/molecules/Segment/Segment'
import {
  FREE_CURRENCY_LABELS,
  amountChipsOf,
  currencyOfLabel,
  labelOfCurrency,
  unitOfCurrency,
} from '@maple-routine/core/lib/cashbook/free-currency'
import { spendCategoryNameOf } from '@maple-routine/core/lib/cashbook/categories'
import { useEtcSpendForm } from '@maple-routine/core/features/cashbook/etc-spend-form'
import { AmountInput, FieldCard, FieldRow, OwnerField, TextField } from '../sheet-fields'
import { RateRow, type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'

export function EtcForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useEtcSpendForm(props.editing, { lastPointRate: props.lastPointRate, dateKey: props.dateKey })
  const { owner, setOwner, name, setName, currency, setCurrency, typedText, setTypedText, rateText, setRateText, rate } = form
  const { saving, removing, submit, remove } = useSpendSubmit(props)

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave: form.canSave,
    saving,
    removing,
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
            chips={amountChipsOf(currency)}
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
            value={form.quantity.text}
            pristine={form.quantity.pristine}
            onChange={form.quantity.set}
          />
        </FieldRow>

        {form.usesPoint && <RateRow value={rateText} onChange={setRateText} valid={rate !== null} />}
      </FieldCard>

      <AmountFigure value={form.figure.value} unit={form.figure.unit} testID="spend-sheet-amount" />

    </>
  )
}
