'use client'

import { HUNDRED_MILLION_QUICK_ADDS, POINT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import { MESO_PER_HUNDRED_MILLION, useMesoMarketExchangeForm } from '@maple-routine/core/features/cashbook/meso-market-exchange-form'
import type { SpendDraft } from '@maple-routine/core/features/cashbook/records'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { useRef, useState } from 'react'

import { AmountFigure } from '../molecules/AmountFigure'
import { AmountInput, AmountRow, FieldCard, INPUT_ROW_CLASS, RowLabel, SaveFooter, SelectRow } from './CashbookFields'

/**
 * 메소마켓의 판매 · 구매 메소 줄. 메소마켓은 1억 단위로만 거래해서 칸은 억 수를 받는다. 떠나 있으면 다른 메소 줄처럼 메소로 보이고, 들어가면
 * 억 수를 치고 단위 글자도 `억` 이 된다. 앱은 입력 카드가 억 수를 받는 자리다.
 */
function HundredMillionRow({ label, value, onChange }: { readonly label: string; readonly value: string; readonly onChange: (next: string) => void }) {
  const row = useRef<HTMLLabelElement>(null)
  const [typing, setTyping] = useState(false)
  const count = mesoValueOf(value)
  return (
    <label ref={row} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} className={`${INPUT_ROW_CLASS} min-h-9 cursor-text py-2`}>
      <RowLabel label={label} />
      <AmountInput
        anchor={row}
        label={label}
        value={value}
        onChange={onChange}
        chips={HUNDRED_MILLION_QUICK_ADDS}
        note="메소마켓은 1억 단위로 거래합니다"
        idleText={count === 0 ? '' : (count * MESO_PER_HUNDRED_MILLION).toLocaleString()}
      />
      <span className="-ml-1.5 shrink-0 text-xs text-text-muted">{typing ? '억' : '메소'}</span>
    </label>
  )
}

/** 시세 줄. 메소마켓에서 1억 메소를 사는 메포다 */
function RateRow(props: { readonly label: string; readonly value: string; readonly onChange: (next: string) => void; readonly required: boolean }) {
  return <AmountRow {...props} unitWord="메포" chips={POINT_QUICK_ADDS} placeholder="메소마켓 시세" />
}

/**
 * 지출 메소마켓 환전 수수료 폼. 메소를 다른 월드로 옮길 때 든 메소를 메이플 ID 에 적는다. 앱 시트의 같은 폼과 줄 차례가 같고, 값과 저장할
 * 기록은 core `useMesoMarketExchangeForm` 이 낸다.
 *
 * 판매만 적고 구매는 나중에 고쳐 열어 더할 수 있어 칸 판도 둘로 나눈다. 센 금액이 0 보다 작으면 수익이라 `기타` 수입으로 적히고, 큰 숫자
 * 위의 작은 글자가 `지출` · `수입` 을 말한다. 큰 숫자는 금액의 크기라 늘 양수다.
 *
 * @example <MesoMarketExchangeForm editing={record} dateKey={dateKey} accounts={accounts} lastPointRate={rate} onSave={save} onClose={close} />
 */
export function MesoMarketExchangeForm(props: {
  readonly editing?: SpendRecord
  readonly dateKey: string
  readonly accounts: readonly SheetAccount[]
  /** 마지막으로 쓴 메소마켓 시세. 본 월드 시세의 기본값 */
  readonly lastPointRate: number | null
  readonly onSave: (draft: SpendDraft) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const form = useMesoMarketExchangeForm(props.editing, { dateKey: props.dateKey, lastPointRate: props.lastPointRate })
  const { saving, submit, remove } = useSpendSubmit(props)

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[22px] pb-0.5">
        <FieldCard>
          <SelectRow
            label="메이플 ID"
            placeholder="메이플 ID 선택"
            options={props.accounts.map((account) => ({ value: account.accountId, label: account.label }))}
            selected={form.accountId}
            onSelect={form.setAccountId}
          />
          <HundredMillionRow label="판매 메소" value={form.soldText} onChange={form.setSoldText} />
          <RateRow label="본 월드 시세 · 1억당" value={form.sellRateText} onChange={form.setSellRateText} required />
        </FieldCard>
        <FieldCard>
          <HundredMillionRow label="구매 메소" value={form.boughtText} onChange={form.setBoughtText} />
          {/* 구매를 적었을 때만 시세가 있어야 한다 */}
          <RateRow label="구매 월드 시세 · 1억당" value={form.buyRateText} onChange={form.setBuyRateText} required={form.buying} />
        </FieldCard>
      </div>
      <SaveFooter
        editing={props.editing !== undefined}
        canSave={form.canSave}
        saving={saving}
        onSave={() => {
          if (form.draft !== null) void submit(form.draft)
        }}
        onDelete={props.onDelete === undefined ? undefined : () => void remove()}
      >
        <div className="flex flex-col gap-1">
          <p className="text-right text-11 text-text-muted">{form.recordKind}</p>
          <AmountFigure value={form.figure} unit="메소" />
        </div>
      </SaveFooter>
    </>
  )
}
