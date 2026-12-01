'use client'

import { Spinner } from '../atoms/Spinner'
import { ModalFrame } from './ModalFrame'

/**
 * 불러오는 중을 한 장으로 말하는 400 창. 앱의 `LoadingModal` 과 같은 내용이다. 머리의 도는 링과 제목, 진행 바와 `끝난 수 / 전체` · 백분율이다.
 * 닫을 수 없다. 닫아도 조회는 계속 도는데 화면은 다 온 것처럼 보이기 때문이다.
 *
 * 전체가 0 이면 아직 정해지지 않은 것이라 숫자 자리에 `-` 를 둔다. `0 / 0` 은 다 끝난 것처럼 읽힌다. 바는 처음부터 세워 둔다. 나중에 붙이면
 * 창이 자란다.
 *
 * @example <LoadingWindow title="체크리스트를 불러오고 있어요" done={done} total={total} />
 */
export function LoadingWindow({ title, done, total }: { readonly title: string; readonly done: number; readonly total: number }) {
  const known = total > 0
  const percent = known ? Math.min(100, Math.round((done / total) * 100)) : 0
  return (
    <ModalFrame width={400} label={title} className="gap-4 rounded-[28px] p-[22px]">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft">
          <Spinner size={20} />
        </span>
        <p className="min-w-0 flex-1 text-base font-bold text-text">{title}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <div
          role="progressbar"
          aria-label={title}
          aria-valuemin={known ? 0 : undefined}
          aria-valuemax={known ? total : undefined}
          aria-valuenow={known ? done : undefined}
          className="h-2 overflow-hidden rounded-full bg-hover"
        >
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
        </div>
        <div className="flex justify-between text-xs tabular-nums">
          <span className="text-text">{known ? `${done} / ${total}` : '- / -'}</span>
          <span className="font-bold text-accent-ink">{known ? `${percent}%` : '-'}</span>
        </div>
      </div>
    </ModalFrame>
  )
}
