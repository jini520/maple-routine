import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { Calendar, ChevronDown } from 'lucide-react'
import { forwardRef } from 'react'

/**
 * 날짜 하나를 고르는 알약. 앱의 `DateSelect` 와 같다. 누르면 달력이 열린다(`CalendarPopover`). 끝의 아래 화살표가 바꿀 수 있다는
 * 신호다. 알약만 두면 값처럼 읽혀 아무도 누르지 않는다.
 *
 * @example <DateSelect ref={anchor} dateKey="2026-11-26" label="적용 시작일" expanded={open} onClick={toggle} />
 */
export const DateSelect = forwardRef<
  HTMLButtonElement,
  {
    readonly dateKey: string
    /** 읽어 주는 이름의 뿌리. `적용 시작일 고르기` 로 읽힌다 */
    readonly label: string
    readonly expanded: boolean
    readonly onClick: () => void
  }
>(function DateSelect({ dateKey, label, expanded, onClick }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${label} 고르기`}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      onClick={onClick}
      className="flex shrink-0 items-center gap-1.5 rounded-full bg-control-track py-1 pr-2 pl-2.5 hover:bg-hover"
    >
      <Calendar size={14} strokeWidth={2} className="text-text-muted" aria-hidden="true" />
      <span className="text-xs text-text tabular-nums">{formatDayLabel(dateKey)}</span>
      <ChevronDown size={12} strokeWidth={2.25} className="text-text-muted" aria-hidden="true" />
    </button>
  )
})
