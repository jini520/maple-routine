'use client'

import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { MVP_WEEKLY_OFF_CHECK } from '@maple-routine/core/features/mvp-grade/ask-copy'
import type { AccountIdentity } from '@maple-routine/core/features/mvp-grade/accounts'
import type { MvpAskAccount } from '@maple-routine/core/features/mvp-grade/flow-store'
import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { mvpBenefitText, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { useCallback, useRef, useState, type ReactNode } from 'react'

import { CheckBox } from '../atoms/CheckBox'
import { AccountRow } from '../molecules/CharacterRow'
import { DateSelect } from '../molecules/DateSelect'
import { MvpGradeGrid, MvpPlate } from '../molecules/MvpGrade'
import { CalendarPopover } from './CalendarPopover'

/**
 * 메이플 ID 카드의 머리. 목록을 받지 못한 ID 는 대표 캐릭터 없이 이름만 선다. 묻는 창의 카드와 설정의 MVP 등급 창이 같이 쓴다.
 *
 * @example <MvpAccountIdentity account={account} trailing={changeButton} />
 */
export function MvpAccountIdentity({
  account,
  trailing,
}: {
  readonly account: AccountIdentity & { readonly accountId: string }
  /** 오른쪽 끝의 버튼 */
  readonly trailing?: ReactNode
}) {
  const nameOf = useMapleIdNameOf()
  if (account.summary === null) {
    return (
      <div className="flex items-center justify-between gap-2.5">
        <p className="text-sm font-semibold text-text">{nameOf(account.accountId)}</p>
        {trailing}
      </div>
    )
  }
  return <AccountRow summary={account.summary} portraitUrl={account.portraitUrl} trailing={trailing} />
}

/**
 * 시작일 한 줄. 왼쪽이 이름이고 오른쪽 알약을 누르면 달력이 열린다. 묻는 창의 카드와 설정의 등급 변경 창이 같이 쓴다.
 *
 * @example <StartDateRow label="적용 시작일" dateKey={start} min={floorDate} max={today} onChange={setStart} />
 */
export function StartDateRow({
  label,
  dateKey,
  min,
  max,
  onChange,
}: {
  readonly label: string
  readonly dateKey: string
  readonly min: string
  readonly max: string
  readonly onChange: (dateKey: string) => void
}) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const close = useCallback(() => setRect(null), [])
  return (
    <div className="flex items-center justify-between gap-2 pl-1">
      <span className="text-xs text-text-muted">{label}</span>
      <DateSelect
        ref={anchor}
        dateKey={dateKey}
        label={label}
        expanded={rect !== null}
        onClick={() => setRect(rect === null ? (anchor.current?.getBoundingClientRect() ?? null) : null)}
      />
      {rect === null ? null : (
        <CalendarPopover
          anchor={anchor}
          anchorRect={rect}
          selected={dateKey}
          min={min}
          max={max}
          onConfirm={(next) => {
            onChange(next)
            close()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}

/**
 * MVP 등급 고르기 카드. 앱의 `MvpPickCard` 와 같은 내용(메이플 ID · 일곱 칸 격자 · 혜택 · 적용 시작일)이고, 넓은 창이라 격자 오른쪽에
 * 혜택과 시작일을 놓는다. 주간 확인에서 바꾸지 않은 ID 는 시작일을 받지 않아 `start` 가 `null` 이고 시작일 줄이 없다.
 *
 * @example <MvpPickCard account={account} grade={grade} onGrade={setGrade} start={start} ... />
 */
export function MvpPickCard({
  account,
  grade,
  onGrade,
  start,
  startLabel,
  floorDate,
  today,
  onStart,
}: {
  readonly account: MvpAskAccount
  readonly grade: MvpGradeKey
  readonly onGrade: (grade: MvpGradeKey) => void
  readonly start: string | null
  readonly startLabel: string
  /** 고를 수 있는 가장 이른 날 */
  readonly floorDate: string
  readonly today: string
  readonly onStart: (dateKey: string) => void
}) {
  return (
    <section aria-label="메이플 ID" className="flex flex-col gap-2.5 rounded-[14px] bg-field p-3">
      <div className="rounded-[10px] bg-panel px-2.5 py-2">
        <MvpAccountIdentity account={account} />
      </div>
      <div className="flex items-center gap-5">
        <div className="w-[332px] shrink-0">
          <MvpGradeGrid selected={grade} onSelect={onGrade} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <p className="px-1 text-xs text-text-muted">{mvpBenefitText(grade)}</p>
          {start === null ? null : <StartDateRow label={startLabel} dateKey={start} min={floorDate} max={today} onChange={onStart} />}
        </div>
      </div>
    </section>
  )
}

function ConfirmRow({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex min-h-5 items-center justify-between gap-3">
      <span className="shrink-0 text-xs text-text-muted">{label}</span>
      <span className="flex min-w-0 justify-end">{children}</span>
    </div>
  )
}

/**
 * MVP 등급 확인 카드. 앱의 `MvpConfirmCard` 와 같다. 메이플 ID 아래 칸 하나에 등급 · 혜택 · 적용 시작일을 둔다. `start` 가 `null` 이면
 * 시작일 줄이 없다.
 *
 * @example <MvpConfirmCard account={account} grade={grade} start={start} startLabel="적용 시작일" />
 */
export function MvpConfirmCard({
  account,
  grade,
  start,
  startLabel,
}: {
  readonly account: MvpAskAccount
  readonly grade: MvpGradeKey
  readonly start: string | null
  readonly startLabel: string
}) {
  return (
    <section aria-label="메이플 ID" className="flex flex-col gap-3 rounded-[14px] bg-field p-3">
      <div className="px-0.5">
        <MvpAccountIdentity account={account} />
      </div>
      <div className="flex flex-col gap-2 rounded-[10px] bg-panel px-3 py-2.5">
        <ConfirmRow label="등급">
          <MvpPlate grade={grade} height={20} />
        </ConfirmRow>
        <ConfirmRow label="혜택">
          <span className="text-xs text-text-muted">{mvpBenefitText(grade)}</span>
        </ConfirmRow>
        {start === null ? null : (
          <ConfirmRow label={startLabel}>
            <span className="text-xs text-text tabular-nums">{formatDayLabel(start)}</span>
          </ConfirmRow>
        )}
      </div>
    </section>
  )
}

/**
 * 확인 자리의 체크 줄 하나. 앱의 `MvpCheckRow` 와 같다. 체크 옆에 이름과 그 아래 흐린 설명이다.
 *
 * @example <MvpCheckRow label={MVP_BULK_APPLY_CHECK.label} hint={MVP_BULK_APPLY_CHECK.hint} checked={bulkApply} onChange={setBulkApply} />
 */
export function MvpCheckRow({
  label,
  hint,
  checked,
  onChange,
}: {
  readonly label: string
  readonly hint: string
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start gap-2 text-left"
    >
      <CheckBox checked={checked} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs text-text">{label}</span>
        <span className="text-11 text-text-muted">{hint}</span>
      </span>
    </button>
  )
}

/**
 * 확인 자리의 `앞으로 등급은 직접 바꿀게요` 체크 줄. 앱의 `MvpWeeklyOffRow` 와 같은 core 문구다.
 *
 * @example <MvpWeeklyOffRow checked={weeklyOff} onChange={setWeeklyOff} />
 */
export function MvpWeeklyOffRow({ checked, onChange }: { readonly checked: boolean; readonly onChange: (checked: boolean) => void }) {
  return (
    <MvpCheckRow label={MVP_WEEKLY_OFF_CHECK.label} hint={MVP_WEEKLY_OFF_CHECK.hint} checked={checked} onChange={onChange} />
  )
}
