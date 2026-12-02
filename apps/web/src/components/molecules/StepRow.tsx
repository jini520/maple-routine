import { Check } from 'lucide-react'

import { Spinner } from '../atoms/Spinner'

/**
 * 진행 창의 단계 줄 하나. 끝난 단계는 체크, 도는 단계는 링, 남은 단계는 빈 원이다. 앱의 `LockStepRow` 와 같은 모양이다. 작업 진행 창과
 * 로그인 뒤 기록 받기 창이 함께 쓴다.
 *
 * @example <StepRow label="보스 수익" state="run" value="3 / 5건" />
 */
export function StepRow({
  label,
  sub,
  state,
  value,
}: {
  readonly label: string
  readonly sub?: string
  readonly state: 'done' | 'run' | 'wait'
  /** 줄 오른쪽 글자. 없으면 비운다 */
  readonly value?: string
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-[10px] bg-field px-3 py-2.5" data-state={state}>
      {state === 'done' ? (
        <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-accent">
          <Check size={12} strokeWidth={2.5} className="text-on-accent" aria-hidden="true" />
        </span>
      ) : state === 'run' ? (
        <Spinner size={18} />
      ) : (
        <span className="size-[18px] shrink-0 rounded-full border-2 border-line" />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-xs font-bold text-text">{label}</span>
        {sub === undefined ? null : <span className="truncate text-11 text-text-muted">{sub}</span>}
      </span>
      {value === undefined ? null : (
        <span
          className={`shrink-0 text-xs tabular-nums ${state === 'wait' ? 'text-text-subtle' : state === 'done' ? 'text-text-muted' : 'font-bold text-text'}`}
        >
          {value}
        </span>
      )}
    </div>
  )
}
