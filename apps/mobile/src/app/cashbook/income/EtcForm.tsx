/**
 * 기타 폼. 다른 분류에 안 드는 수입.
 *
 * 통화가 서는 자리는 여기 하나다. 아이템 판매는 경매장이라 메소이고 사냥도 메소다. 분류가 이미
 * 아는 것을 다시 묻지 않는다. 이벤트 보상이 메포·캐시로도 들어오므로 이 분류만 축이 갈린다.
 *
 * 금액 × 수량이다. 줄 차례가 지출 기타와 같아서 한쪽을 고칠 때 다른 쪽이 눈에 들어온다. 큰
 * 숫자는 그 곱을 **메소 축으로 옮긴 값**이고 못 친다. 캐시만 환산 밖이다.
 */
import { View } from 'react-native'

import { CellButton, PressableCell, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { FREE_CURRENCY_LABELS, amountChipsOf, currencyOfLabel, labelOfCurrency, unitOfCurrency } from '@maple-routine/core/lib/cashbook/free-currency'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { useEtcIncomeForm } from '@maple-routine/core/features/cashbook/etc-income-form'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow, OwnerField, TextField } from '../sheet-fields'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { POINT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'

export function EtcForm(
  props: IncomeFormProps & {
    /** 마지막으로 쓴 메소마켓 시세. 메포로 적을 때의 기본값이다. */
    lastPointRate: number | null
  },
): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useEtcIncomeForm(props.editing, { lastPointRate: props.lastPointRate, dateKey: props.dateKey })
  const { name, currency, typedText, rateText, rate, usesPoint } = form
  const { saving, removing, submit, remove } = useSheetSubmit(props)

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
        <OwnerField
          characters={props.characters}
          accounts={props.accounts}
          selected={form.owner}
          onSelect={form.setOwner}
          testID="income-sheet-chain"
        />

        <FieldRow label="내용" labelTestID="income-sheet-name-label">
          <TextField
            testID="income-sheet-name"
            label="내용"
            placeholder="내용"
            value={name}
            onChange={form.setName}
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
              onSelect={(label) => form.setCurrency(currencyOfLabel(label))}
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
            chips={amountChipsOf(currency)}
            value={typedText}
            onChange={form.setTypedText}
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
            value={form.quantity.text}
            pristine={form.quantity.pristine}
            onChange={form.quantity.set}
          />
        </FieldRow>

        {usesPoint && (
          // 메포를 메소 축으로 옮기는 값. **1억 메소당 메포**다.
          <PressableCell className={FIELD_CELL_CLASS}>
            <Text className="shrink-0 text-xs text-text-muted">
              시세 · 1억당
              <Text testID="income-sheet-required" className="text-error-ink">
                {' *'}
              </Text>
            </Text>
            <View className="flex-1 flex-row items-center justify-end">
              <CellButton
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
                    onConfirm: form.setRateText,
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
              </CellButton>
              <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메포</Text>
            </View>
          </PressableCell>
        )}
      </FieldCard>

      <AmountFigure
        // 합계이고 못 친다. 사람이 치는 것은 금액 한 개 값이지 합계가 아니다.
        value={form.figure.value}
        unit={form.figure.unit}
        testID="income-sheet-amount"
      />

    </>
  )
}
