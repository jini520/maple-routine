'use client'

import { Spinner } from '../atoms/Spinner'
import { ProgressMeter } from '../molecules/ProgressMeter'
import { ModalFrame } from './ModalFrame'

/**
 * 불러오는 중을 한 장으로 말하는 400 창. 앱의 `LoadingModal` 과 같은 내용이다. 머리의 도는 링과 제목, 진행 바와 `끝난 수 / 전체` · 백분율이다.
 * 닫을 수 없다. 닫아도 조회는 계속 도는데 화면은 다 온 것처럼 보이기 때문이다.
 *
 * 바는 처음부터 세워 둔다. 나중에 붙이면 창이 자란다.
 *
 * @example <LoadingWindow title="체크리스트를 불러오고 있어요" done={done} total={total} />
 */
export function LoadingWindow({ title, done, total }: { readonly title: string; readonly done: number; readonly total: number }) {
  return (
    <ModalFrame width={400} label={title} className="gap-4 rounded-[28px] p-[22px]">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft">
          <Spinner size={20} />
        </span>
        <p className="min-w-0 flex-1 text-base font-bold text-text">{title}</p>
      </div>
      <ProgressMeter label={title} done={done} total={total} />
    </ModalFrame>
  )
}
