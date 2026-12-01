import { Minus, Plus } from 'lucide-react'

/**
 * 수 하나를 하나씩 올리고 내리는 스테퍼. 앱의 `Stepper` 와 같다. 홈 안에 `−` · 수 · `+` 이고, 끝에 닿으면 그쪽 버튼을 흐리게 막는다.
 *
 * @example <NumberStepper label="스우 파티원 수" value={3} min={1} max={6} onChange={setSize} />
 */
export function NumberStepper({
  label,
  value,
  min = 1,
  max,
  onChange,
}: {
  /** 읽어 줄 이름 */
  readonly label: string
  readonly value: number
  readonly min?: number
  readonly max: number
  readonly onChange: (value: number) => void
}) {
  const button = 'flex h-[30px] w-9 items-center justify-center rounded-full bg-control-thumb text-text shadow-[0_1px_2px_rgba(0,0,0,0.14)] disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center rounded-full bg-control-track p-0.5">
      <button type="button" aria-label="하나 줄이기" disabled={value <= min} onClick={() => onChange(value - 1)} className={button}>
        <Minus aria-hidden="true" size={14} strokeWidth={2} />
      </button>
      <span aria-live="polite" className="w-10 text-center text-sm font-bold text-text tabular-nums">
        {value}
      </span>
      <button type="button" aria-label="하나 늘리기" disabled={value >= max} onClick={() => onChange(value + 1)} className={button}>
        <Plus aria-hidden="true" size={14} strokeWidth={2} />
      </button>
    </div>
  )
}
