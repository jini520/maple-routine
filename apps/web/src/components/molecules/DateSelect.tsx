import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { Calendar, ChevronDown } from 'lucide-react'
import { forwardRef } from 'react'

const PILL_CLASS = 'flex shrink-0 items-center gap-1.5 rounded-full bg-control-track py-1'

type DateSelectProps = {
  readonly dateKey: string
  /** 읽어 주는 이름의 뿌리. `적용 시작일 고르기` 로 읽힌다 */
  readonly label: string
  /** 알약 글자. 없으면 요일이 붙은 `11월 26일 (목)` 이다. 거래 내역의 기간은 요일 없이 `8월 26일` 이다 */
  readonly text?: string
} & (
  | {
      /** 바꿀 수 없는 날짜. 화살표 없이 서고 누를 수 없다. 거래 내역 상세 창의 날짜다 */
      readonly readOnly: true
    }
  | {
      readonly readOnly?: false
      readonly expanded: boolean
      readonly onClick: () => void
    }
)

/**
 * 날짜 하나를 고르는 알약. 앱의 `DateSelect` 와 같다. 누르면 달력이 열린다(`CalendarPopover`). 끝의 아래 화살표가 바꿀 수 있다는
 * 신호다. 알약만 두면 값처럼 읽혀 아무도 누르지 않는다. 그래서 바꿀 수 없는 날짜(`readOnly`)는 화살표를 떼어 값으로 읽히게 한다.
 *
 * @example <DateSelect ref={anchor} dateKey="2026-11-26" label="적용 시작일" expanded={open} onClick={toggle} />
 * @example <DateSelect readOnly dateKey={row.dateKey} label="거래한 날" text={tradeDateLabel(row.dateKey, todayDateKey, true)} />
 */
export const DateSelect = forwardRef<HTMLButtonElement, DateSelectProps>(function DateSelect(props, ref) {
  const text = props.text ?? formatDayLabel(props.dateKey)
  const icon = <Calendar size={14} strokeWidth={2} className="text-text-muted" aria-hidden="true" />
  if (props.readOnly === true) {
    return (
      <span aria-label={`${props.label} ${text}`} className={`${PILL_CLASS} px-2.5`}>
        {icon}
        <span aria-hidden="true" className="text-xs text-text tabular-nums">
          {text}
        </span>
      </span>
    )
  }
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${props.label} 고르기`}
      aria-haspopup="dialog"
      aria-expanded={props.expanded}
      onClick={props.onClick}
      className={`${PILL_CLASS} pr-2 pl-2.5 hover:bg-hover`}
    >
      {icon}
      <span className="text-xs text-text tabular-nums">{text}</span>
      <ChevronDown size={12} strokeWidth={2.25} className="text-text-muted" aria-hidden="true" />
    </button>
  )
})
