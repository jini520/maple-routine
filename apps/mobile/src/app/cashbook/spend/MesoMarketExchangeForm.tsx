/**
 * 메소마켓 환전 수수료 폼. 메소를 다른 월드로 옮길 때 든 메소를 메이플 ID 에 적는다.
 *
 * 판매만 적고 구매는 나중에 수정 시트에서 더할 수 있다. 금액이 0 보다 작으면 수익이라 저장하는 쪽이 `기타` 수입으로 적는다.
 * 판매와 구매가 따로 적히는 일이라 칸 카드도 둘로 나눈다. 값과 저장할 기록은 웹 창과 같은 core `useMesoMarketExchangeForm` 이 낸다.
 */
import { Pressable } from 'react-native'

import { Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { HUNDRED_MILLION_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { spendCategoryNameOf } from '@maple-routine/core/lib/cashbook/categories'
import { MESO_PER_HUNDRED_MILLION, useMesoMarketExchangeForm } from '@maple-routine/core/features/cashbook/meso-market-exchange-form'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { FieldCard, FieldRow, SelectRow } from '../sheet-fields'
import { RateRow, type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'

/** 메소마켓은 1억 단위로만 거래해서 입력 카드는 억 수만 받는다. 줄에는 다른 메소 칸처럼 메소로 적는다 */
function HundredMillionField(props: { testID: string; label: string; value: string; onChange: (next: string) => void }): React.JSX.Element {
  const count = mesoValueOf(props.value)
  return (
    <FieldRow label={props.label}>
      <Pressable
        testID={props.testID}
        role="button"
        aria-label={props.label}
        onPress={() =>
          openInputCard({
            label: props.label,
            context: '메소마켓은 1억 단위로 거래합니다',
            unit: '억',
            chips: HUNDRED_MILLION_QUICK_ADDS,
            value: props.value,
            onConfirm: (next) => props.onChange(String(Math.floor(mesoValueOf(next))).replace(/^0$/, '')),
          })
        }
        className="h-5 flex-1"
      >
        <Text className={`text-right text-sm ${count === 0 ? 'text-text-disabled' : 'font-semibold text-text'}`} style={TABULAR_NUMS}>
          {(count * MESO_PER_HUNDRED_MILLION).toLocaleString()}
        </Text>
      </Pressable>
      <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
    </FieldRow>
  )
}

export function MesoMarketExchangeForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useMesoMarketExchangeForm(props.editing, { dateKey: props.dateKey, lastPointRate: props.lastPointRate })
  const { saving, submit, remove } = useSpendSubmit(props)

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave: form.canSave,
    saving,
    onSave: () => {
      if (form.draft !== null) void submit(form.draft)
    },
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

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
        <SelectRow
          testID="spend-sheet-exchange-account"
          label="메이플 ID"
          placeholder="메이플 ID 선택"
          options={props.accounts.map((account) => ({ value: account.accountId, label: account.label }))}
          selected={form.accountId}
          onSelect={form.setAccountId}
        />
        <HundredMillionField testID="spend-sheet-exchange-sold" label="판매 메소" value={form.soldText} onChange={form.setSoldText} />
        <RateRow
          testID="spend-sheet-exchange-sell-rate"
          label="본 월드 시세 · 1억당"
          value={form.sellRateText}
          onChange={form.setSellRateText}
          valid={form.sellRateValid}
        />
      </FieldCard>

      <FieldCard>
        <HundredMillionField testID="spend-sheet-exchange-bought" label="구매 메소" value={form.boughtText} onChange={form.setBoughtText} />
        <RateRow
          testID="spend-sheet-exchange-buy-rate"
          label="구매 월드 시세 · 1억당"
          required={form.buying}
          value={form.buyRateText}
          onChange={form.setBuyRateText}
          valid={form.buyRateValid}
        />
      </FieldCard>

      {/* 지출인지 수입인지. 칸이 아니라 큰 숫자 바로 위의 작은 글자다. 큰 숫자는 금액의 크기라 늘 양수다. */}
      <Text testID="spend-sheet-exchange-record" className="-mb-2.5 text-right text-11 text-text-muted">
        {form.recordKind}
      </Text>
      <AmountFigure value={form.figure} unit="메소" testID="spend-sheet-amount" />
    </>
  )
}
