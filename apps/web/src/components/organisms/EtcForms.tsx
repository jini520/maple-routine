'use client'

import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import { useEtcIncomeForm } from '@maple-routine/core/features/cashbook/etc-income-form'
import { useEtcSpendForm } from '@maple-routine/core/features/cashbook/etc-spend-form'
import { accountOwnerValue } from '@maple-routine/core/features/cashbook/owner-value'
import type { IncomeDraft, SpendDraft } from '@maple-routine/core/features/cashbook/records'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { POINT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { FREE_CURRENCY_LABELS, amountChipsOf, currencyOfLabel, labelOfCurrency, unitOfCurrency } from '@maple-routine/core/lib/cashbook/free-currency'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import type { ReactNode } from 'react'

import { AmountFigure } from '../molecules/AmountFigure'
import { AmountRow, FieldCard, SaveFooter, SegmentRow, SelectRow, TextRow, characterSelectOptions, type CashbookCharacter } from './CashbookFields'

/**
 * 수입 기타 폼. 다른 분류에 안 드는 수입이다. 앱 시트의 기타 폼과 같은 줄 차례이고, 값과 저장할 기록은 core `useEtcIncomeForm` 이 낸다.
 *
 * 이벤트 보상이 메포 · 캐시로도 들어오므로 통화가 서는 수입은 이 분류 하나다. 메포를 고르면 메소 축으로 옮길 시세 줄이 선다.
 *
 * @example <EtcIncomeForm editing={record} dateKey={dateKey} characters={characters} accounts={accounts} lastPointRate={rate} onSave={save} onClose={close} />
 */
export function EtcIncomeForm(props: {
  readonly editing?: IncomeRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 캐릭터 뒤에 서는 메이플 ID 보기 */
  readonly accounts: readonly SheetAccount[]
  /** 마지막으로 쓴 메소마켓 시세. 메포로 적을 때의 기본값 */
  readonly lastPointRate: number | null
  readonly onSave: (draft: IncomeDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useEtcIncomeForm(props.editing, { lastPointRate: props.lastPointRate, dateKey: props.dateKey })
  const { saving, submit, remove } = useSheetSubmit(props)

  return (
    <EtcFields form={form} characters={props.characters} accounts={props.accounts}>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        onSave={() => void submit(form.draft)}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.figure.value} unit={form.figure.unit} />
      </SaveFooter>
    </EtcFields>
  )
}

/**
 * 지출 기타 폼. 다른 분류에 안 드는 지출이다. 캐시는 여기서만 산다. 수입 기타와 같은 칸이고, 값과 저장할 기록은 core `useEtcSpendForm` 이
 * 낸다. 메포 지출은 적힌 메소마켓 수수료율로 메소 축을 센다.
 *
 * @example <EtcSpendForm editing={record} dateKey={dateKey} characters={characters} accounts={accounts} lastPointRate={rate} onSave={save} onClose={close} />
 */
export function EtcSpendForm(props: {
  readonly editing?: SpendRecord
  readonly dateKey: string
  readonly characters: readonly CashbookCharacter[]
  /** 캐릭터 뒤에 서는 메이플 ID 보기 */
  readonly accounts: readonly SheetAccount[]
  /** 마지막으로 쓴 메소마켓 시세. 메포로 적을 때의 기본값 */
  readonly lastPointRate: number | null
  readonly onSave: (draft: SpendDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useEtcSpendForm(props.editing, { lastPointRate: props.lastPointRate, dateKey: props.dateKey })
  const { saving, submit, remove } = useSpendSubmit(props)

  return (
    <EtcFields form={form} characters={props.characters} accounts={props.accounts}>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        onSave={() => void submit(form.draft)}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <AmountFigure value={form.figure.value} unit={form.figure.unit} />
      </SaveFooter>
    </EtcFields>
  )
}

/** 두 기타 폼이 함께 쓰는 값. 수입 · 지출 훅이 같은 이름으로 낸다 */
type EtcFormState = Pick<
  ReturnType<typeof useEtcIncomeForm>,
  'owner' | 'setOwner' | 'name' | 'setName' | 'quantity' | 'typedText' | 'setTypedText' | 'currency' | 'setCurrency' | 'rateText' | 'setRateText' | 'usesPoint'
>

/**
 * 두 기타 폼의 칸. 수입 기타와 지출 기타는 같은 차례로 캐릭터 · 내용 · 통화 · 금액 · 수량 · 시세를 묻는다. 바닥은 `children` 으로 받는다.
 *
 * @example <EtcFields form={form} characters={characters} accounts={accounts}><SaveFooter … /></EtcFields>
 */
export function EtcFields({
  form,
  characters,
  accounts,
  children,
}: {
  readonly form: EtcFormState
  readonly characters: readonly CashbookCharacter[]
  /** 캐릭터 뒤에 서는 메이플 ID 보기 */
  readonly accounts: readonly SheetAccount[]
  readonly children: ReactNode
}) {
  const { currency } = form
  const owners = [
    ...characterSelectOptions(characters),
    ...accounts.map((account) => ({ value: accountOwnerValue(account.accountId), label: account.label })),
  ]

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
        <FieldCard>
          <SelectRow label="캐릭터" placeholder="캐릭터 선택" options={owners} selected={form.owner} onSelect={form.setOwner} />
          <TextRow label="내용" placeholder="내용" value={form.name} onChange={form.setName} />
          <SegmentRow
            label="통화"
            options={FREE_CURRENCY_LABELS}
            selected={labelOfCurrency(currency)}
            onSelect={(label) => form.setCurrency(currencyOfLabel(label))}
          />
          {/* 통화 밑이다. 무엇으로 냈는지를 정한 다음에 얼마인지를 친다 */}
          <AmountRow
            label="금액"
            value={form.typedText}
            onChange={form.setTypedText}
            unitWord={unitOfCurrency(currency)}
            reading={currency === 'meso'}
            chips={amountChipsOf(currency)}
          />
          {/* 무엇을 세는지 몰라 단위와 칩을 두지 않는다 */}
          <AmountRow label="수량" value={form.quantity.text} onChange={form.quantity.set} chips={[]} pristine={form.quantity.pristine} count />
          {form.usesPoint ? (
            <AmountRow
              label="시세 · 1억당"
              value={form.rateText}
              onChange={form.setRateText}
              unitWord="메포"
              chips={POINT_QUICK_ADDS}
              placeholder="메소마켓 시세"
              required
            />
          ) : null}
        </FieldCard>
      </div>
      {children}
    </>
  )
}
