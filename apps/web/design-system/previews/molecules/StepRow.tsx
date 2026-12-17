import { SIGN_IN_PULL_GROUPS } from '@maple-routine/core/features/server-sync/sign-in-pull-progress'

import { StepRow } from '../../../src/components/molecules/StepRow'
import type { Cards } from '../../card'

export const cards = {
  StepRow: {
    height: 170,
    render: () => (
      <div className="flex w-[436px] flex-col gap-1.5">
        <StepRow label="넥슨 로그인 확인" state="done" />
        <StepRow label={SIGN_IN_PULL_GROUPS[1]?.label ?? ''} state="run" value="3 / 5건" />
        <StepRow label={SIGN_IN_PULL_GROUPS[2]?.label ?? ''} state="wait" value="대기" />
      </div>
    ),
  },
} satisfies Cards
