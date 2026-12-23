import { ChevronDown, type LucideIcon } from 'lucide-react'
import { forwardRef, type ReactNode } from 'react'

import { IconBadge } from '../atoms/IconBadge'

/** 값 글자의 상태. 틀린 종료의 빨강과 지난 주의 흐림이 바꿀 수 있음의 주황보다 앞선다 */
export interface ValueTone {
  readonly invalid: boolean
  readonly muted: boolean
  readonly readOnly: boolean
}

/** 값 글자색 */
export function valueColor(tone: ValueTone): string {
  if (tone.invalid) return 'text-rise'
  if (tone.muted) return 'text-text-subtle'
  return tone.readOnly ? 'text-text' : 'text-accent-ink'
}

/**
 * 파티 스케줄 창의 값 타일. 아이콘 원 · 라벨 · 값이고, 바꿀 수 있으면 값이 주황이고 끝에 아래 화살표가 붙어 누르면 고르개가 열린다.
 * 상세(읽기)는 검은 값에 화살표가 없다. 그래야 두 화면이 갈린다.
 *
 * @example <AppointmentTile ref={startRef} label="시작" icon={Clock} name="시작 시각 고르기" tone={tone} open={open} onClick={toggle}>23:00</AppointmentTile>
 */
export const AppointmentTile = forwardRef<
  HTMLButtonElement,
  {
    readonly label: string
    readonly icon: LucideIcon
    /** 읽어 주는 이름(`시작 시각 고르기`) */
    readonly name: string
    readonly tone: ValueTone
    readonly open?: boolean
    readonly onClick?: () => void
    readonly disabled?: boolean
    /** 타일의 폭 · 여백 */
    readonly className?: string
    readonly children: ReactNode
  }
>(function AppointmentTile({ label, icon, name, tone, open = false, onClick, disabled = false, className = '', children }, ref) {
  const body = (
    <>
      <IconBadge icon={icon} tone="accent" size={32} />
      <span className="flex min-w-0 flex-col items-start">
        <span className="text-xs text-text-muted">{label}</span>
        <span className={`flex items-center gap-[3px] text-sm font-bold whitespace-nowrap tabular-nums ${valueColor(tone)}`}>
          {children}
          {tone.readOnly ? null : (
            <ChevronDown size={14} strokeWidth={2} aria-hidden="true" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          )}
        </span>
      </span>
    </>
  )
  const boxClass = `flex items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-left ${open ? 'bg-accent-soft' : 'bg-field'} ${className}`
  if (tone.readOnly) return <div className={boxClass}>{body}</div>
  return (
    <button ref={ref} type="button" aria-label={name} aria-expanded={open} disabled={disabled} onClick={onClick} className={`${boxClass} enabled:hover:bg-hover`}>
      {body}
    </button>
  )
})
