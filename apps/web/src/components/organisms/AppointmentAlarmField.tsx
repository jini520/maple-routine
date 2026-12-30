'use client'

import { LEAD_PRESETS, MINUTE_STEP, formatLead } from '@maple-routine/core/features/party-appointments/draft'
import { forwardRef } from 'react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { CheckBox } from '../atoms/CheckBox'
import { TimePopover } from './TimePopover'

/** 알림 알약 하나. 팝오버가 `직접` 알약을 재서 그 아래에 앉으므로 ref 를 받는다 */
const Pill = forwardRef<
  HTMLButtonElement,
  { readonly label: string; readonly selected: boolean; readonly disabled: boolean; readonly onClick: () => void }
>(function Pill({ label, selected, disabled, onClick }, ref) {
  const on = selected && !disabled
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full px-2 py-[3px] text-xs font-semibold whitespace-nowrap disabled:opacity-50 ${
        on ? 'bg-accent text-on-accent' : 'bg-hover text-text-muted enabled:hover:text-text'
      }`}
    >
      {label}
    </button>
  )
})

/**
 * 파티 스케줄 창의 알림 칸. 앱의 `AppointmentAlarmField` 와 같다. `알림` 체크 상자가 쓸지를 정하고, 켜면 알약 줄에서 몇 분 전인지
 * 고른다. 끄면 알약은 흐리게 막힌다. `직접` 은 그 알약 아래에 `시간 | 분 전` 휠 팝오버를 띄운다.
 *
 * @example <AppointmentAlarmField alarmOn={draft.alarmOn} leadMinutes={draft.leadMinutes} onToggle={…} onChangeLead={…} />
 */
export function AppointmentAlarmField({
  alarmOn,
  leadMinutes,
  onToggle,
  onChangeLead,
}: {
  readonly alarmOn: boolean
  readonly leadMinutes: number
  readonly onToggle: (on: boolean) => void
  readonly onChangeLead: (leadMinutes: number) => void
}) {
  const { ref: customRef, rect: customRect, toggle: toggleCustom, close: closeCustom } = usePopoverAnchor<HTMLButtonElement>()
  const isCustom = !LEAD_PRESETS.includes(leadMinutes)
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        role="checkbox"
        aria-checked={alarmOn}
        onClick={() => onToggle(!alarmOn)}
        className="flex items-center gap-1.5 self-start text-sm font-semibold text-text"
      >
        <CheckBox checked={alarmOn} />
        알림
      </button>
      {/* 알림을 꺼도 알약 줄은 접지 않는다. 흐리게 막아 두어, 켜면 무엇을 고를 수 있는지 미리 보인다. */}
      <div className="flex flex-wrap gap-[5px]">
        {LEAD_PRESETS.map((lead) => (
          <Pill key={lead} label={formatLead(lead)} selected={leadMinutes === lead} disabled={!alarmOn} onClick={() => onChangeLead(lead)} />
        ))}
        <Pill
          ref={customRef}
          label={isCustom ? `직접 · ${formatLead(leadMinutes)}` : '직접'}
          selected={isCustom}
          disabled={!alarmOn}
          onClick={toggleCustom}
        />
      </div>
      {customRect === null ? null : (
        <TimePopover
          anchor={customRef}
          anchorRect={customRect}
          minutes={leadMinutes}
          step={MINUTE_STEP}
          units={{ hour: '시간', minute: '분 전' }}
          onConfirm={(lead) => {
            onChangeLead(lead)
            closeCustom()
          }}
          onClose={closeCustom}
        />
      )}
    </div>
  )
}
