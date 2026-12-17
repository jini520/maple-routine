import { Minus, Plus } from 'lucide-react'

/**
 * 크기마다 단추 · 수 칸 · 아이콘. `lg` 는 창 안의 줄, `md` 는 앱 `Stepper` 의 `md` 와 같은 100 × 36, `sm` 은 앱 `sm` 과 같은 76 × 28 이고
 * 계산기 보스 줄이 쓴다
 */
const SIZES = {
  lg: { button: 'h-[30px] w-9 text-text', value: 'w-10 text-sm', icon: 14, stroke: 2 },
  md: { button: 'size-8 text-text-muted', value: 'w-8 text-sm', icon: 12, stroke: 1.25 },
  sm: { button: 'size-6 text-text-muted', value: 'w-6 text-xs', icon: 10, stroke: 1.25 },
} as const

/**
 * 수 하나를 하나씩 올리고 내리는 스테퍼. 앱의 `Stepper` 와 같다. 홈 안에 `−` · 수 · `+` 이고, 끝에 닿으면 그쪽 버튼을 흐리게 막는다.
 *
 * @example <NumberStepper label="스우 파티원 수" value={3} min={1} max={6} onChange={setSize} />
 * @example <NumberStepper size="md" label="분배 파티원 수" value={split.partySize} max={MAX_PARTY_SIZE} onChange={split.setPartySize} />
 */
export function NumberStepper({
  label,
  value,
  min = 1,
  max,
  onChange,
  size = 'lg',
}: {
  /** 읽어 줄 이름 */
  readonly label: string
  readonly value: number
  readonly min?: number
  readonly max: number
  readonly onChange: (value: number) => void
  readonly size?: keyof typeof SIZES
}) {
  const shape = SIZES[size]
  const button = `flex ${shape.button} items-center justify-center rounded-full bg-control-thumb shadow-[0_1px_2px_rgba(0,0,0,0.14)] disabled:opacity-40`
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center rounded-full bg-control-track p-0.5">
      <button type="button" aria-label="하나 줄이기" disabled={value <= min} onClick={() => onChange(value - 1)} className={button}>
        <Minus aria-hidden="true" size={shape.icon} strokeWidth={shape.stroke} />
      </button>
      <span aria-live="polite" className={`${shape.value} text-center font-bold text-text tabular-nums`}>
        {value}
      </span>
      <button type="button" aria-label="하나 늘리기" disabled={value >= max} onClick={() => onChange(value + 1)} className={button}>
        <Plus aria-hidden="true" size={shape.icon} strokeWidth={shape.stroke} />
      </button>
    </div>
  )
}
