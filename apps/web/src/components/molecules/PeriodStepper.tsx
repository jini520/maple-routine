import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, type LucideIcon } from 'lucide-react'

/** 스테퍼 버튼 하나 */
export interface StepperAction {
  readonly label: string
  readonly onClick: () => void
  readonly disabled?: boolean
}

/**
 * 두 벌. `md` 는 파티 스케줄의 본문 위 줄이고, `sm` 은 보스 수입처럼 페이지 제목 줄 안에 서는 작은 스테퍼다. 제목 줄의 `panel` 판 위라
 * 버튼이 `panel` 이다.
 *
 * 좁은 폭의 `md` 는 앱의 크기(버튼 32 · 이름 14 · 날짜 11)다. 넓은 폭의 크기로는 `12월 3주차` 처럼 이름이 긴 주에서 양 끝 버튼이 화면 밖으로
 * 나간다.
 */
const SIZES = {
  md: {
    button: 'h-7 w-[34px] bg-field phone:w-8 disabled:opacity-35',
    icon: 16,
    row: 'gap-1.5 phone:max-w-full phone:gap-1',
    label: 'items-center gap-1.5 px-1.5 phone:min-w-0 phone:px-0',
    primary: 'text-base phone:shrink-0 phone:text-sm',
    secondary: 'text-sm phone:min-w-0 phone:truncate phone:text-11',
  },
  sm: {
    button: 'h-[30px] w-9 bg-panel disabled:opacity-30 phone:w-8',
    icon: 18,
    row: 'gap-[3px] phone:max-w-full',
    label: 'items-baseline gap-1.5 px-1.5 phone:min-w-0 phone:gap-1 phone:px-0',
    primary: 'text-sm phone:shrink-0',
    secondary: 'text-xs phone:min-w-0 phone:truncate phone:text-11',
  },
} as const

function StepButton({ icon: Icon, action, size }: { readonly icon: LucideIcon; readonly action: StepperAction; readonly size: keyof typeof SIZES }) {
  return (
    <button
      type="button"
      aria-label={action.label}
      disabled={action.disabled === true}
      onClick={action.onClick}
      className={`flex shrink-0 items-center justify-center rounded-full text-text enabled:hover:bg-hover ${SIZES[size].button}`}
    >
      <Icon size={SIZES[size].icon} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}

/**
 * 기간 스테퍼. 앱의 `PeriodStepper` 와 같은 차례(이번으로 · 이전 · 이름 · 다음 · 이번으로)다. 쓸 수 없는 쪽은 흐리게 막힌다.
 *
 * 왼쪽 겹화살표(`jumpBack`)는 미래로도 갈 수 있는 기간에만 준다(파티 스케줄). 보스 수입처럼 지난 기간만 보는 곳은 이번으로 돌아오는 쪽이
 * 오른쪽뿐이라 안 준다. 파티 시간 정하기 창은 앱의 화면처럼 겹화살표를 둘 다 안 준다.
 *
 * @example <PeriodStepper primary="이번 주" secondary="11월 26일 ~ 12월 2일" jumpBack={…} prev={…} next={…} jumpForward={…} />
 * @example <PeriodStepper size="sm" primary="이번 주" secondary="11월 26일 ~ 12월 2일" prev={…} next={…} jumpForward={…} />
 *
 * 월간의 지난 달은 이름이 곧 날짜(`2026년 10월`)라 둘째 글자를 두 번 적지 않는다.
 */
export function PeriodStepper({
  primary,
  secondary,
  year = null,
  jumpBack,
  prev,
  next,
  jumpForward,
  size = 'md',
}: {
  /** 기간 이름(`이번 주` · `9월 1주차`) */
  readonly primary: string
  /** 날짜 범위 */
  readonly secondary: string
  /** 이름 앞에 작게 서는 연도. 주간 이름은 연도가 없어 해를 넘겨 거슬러 올라가면 어느 해인지가 사라진다 */
  readonly year?: string | null
  readonly jumpBack?: StepperAction
  readonly prev: StepperAction
  readonly next: StepperAction
  readonly jumpForward?: StepperAction
  readonly size?: keyof typeof SIZES
}) {
  const sized = SIZES[size]
  return (
    <div className={`flex items-center ${sized.row}`}>
      {jumpBack === undefined ? null : <StepButton icon={ChevronsLeft} action={jumpBack} size={size} />}
      <StepButton icon={ChevronLeft} action={prev} size={size} />
      <p className={`flex whitespace-nowrap tabular-nums ${sized.label}`} aria-live="polite">
        {year === null ? null : <span className="-mr-0.5 text-11 text-text-muted">{year}</span>}
        <span className={`font-bold text-text ${sized.primary}`}>{primary}</span>
        {secondary === primary ? null : <span className={`text-text-muted ${sized.secondary}`}>{secondary}</span>}
      </p>
      <StepButton icon={ChevronRight} action={next} size={size} />
      {jumpForward === undefined ? null : <StepButton icon={ChevronsRight} action={jumpForward} size={size} />}
    </div>
  )
}
