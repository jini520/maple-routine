import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, type LucideIcon } from 'lucide-react'

/** 스테퍼 버튼 하나 */
export interface StepperAction {
  readonly label: string
  readonly onClick: () => void
  readonly disabled?: boolean
}

function StepButton({ icon: Icon, action }: { readonly icon: LucideIcon; readonly action: StepperAction }) {
  return (
    <button
      type="button"
      aria-label={action.label}
      disabled={action.disabled === true}
      onClick={action.onClick}
      className="flex h-7 w-[34px] shrink-0 items-center justify-center rounded-full bg-field text-text enabled:hover:bg-hover disabled:opacity-35"
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}

/**
 * 기간 스테퍼. 앱의 `PeriodStepper` 와 같은 차례(이번으로 · 이전 · 이름 · 다음 · 이번으로)이고, 미래로도 갈 수 있어 이번으로 돌아오는
 * 겹화살표가 양쪽에 있다. 쓸 수 없는 쪽은 흐리게 막힌다.
 *
 * @example <PeriodStepper primary="이번 주" secondary="11월 26일 ~ 12월 2일" jumpBack={…} prev={…} next={…} jumpForward={…} />
 */
export function PeriodStepper({
  primary,
  secondary,
  jumpBack,
  prev,
  next,
  jumpForward,
}: {
  /** 기간 이름(`이번 주` · `9월 1주차`) */
  readonly primary: string
  /** 날짜 범위 */
  readonly secondary: string
  readonly jumpBack: StepperAction
  readonly prev: StepperAction
  readonly next: StepperAction
  readonly jumpForward: StepperAction
}) {
  return (
    <div className="flex items-center gap-1.5">
      <StepButton icon={ChevronsLeft} action={jumpBack} />
      <StepButton icon={ChevronLeft} action={prev} />
      <p className="flex items-center gap-1.5 px-1.5 whitespace-nowrap tabular-nums" aria-live="polite">
        <span className="text-base font-bold text-text">{primary}</span>
        <span className="text-sm text-text-muted">{secondary}</span>
      </p>
      <StepButton icon={ChevronRight} action={next} />
      <StepButton icon={ChevronsRight} action={jumpForward} />
    </div>
  )
}
