import { StepRow } from '../../../src/components/molecules/StepRow'
import type { Cards } from '../../card'

export const cards = {
  StepRow: {
    height: 170,
    render: () => (
      <div className="flex w-[436px] flex-col gap-1.5">
        <StepRow label="넥슨 로그인 확인" state="done" />
        <StepRow label="설정 · 캐릭터 · 스케줄" state="run" />
        <StepRow label="설정 · 캐릭터 · 스케줄" state="wait" value="대기" />
      </div>
    ),
  },
} satisfies Cards
