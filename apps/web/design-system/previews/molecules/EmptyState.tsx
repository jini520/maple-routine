import { NO_SUB_KEYS_COPY } from '@maple-routine/core/features/account-manage/copy'
import { Calendar, KeyRound, PackageOpen } from 'lucide-react'

import { EmptyState } from '../../../src/components/molecules/EmptyState'
import type { Cards } from '../../card'

export const cards = {
  EmptyState: {
    height: 610,
    render: () => (
      <div className="flex w-[360px] flex-col gap-3">
        <EmptyState
          icon={PackageOpen}
          title="이 주에 기록된 아이템이 없습니다"
          description="보스 수입에서 아이템을 먼저 기록하면 여기서 값을 매길 수 있습니다"
        />
        <EmptyState icon={Calendar} title="아직 기록이 없어요" radius={14} />
        <div className="rounded-[28px] bg-panel p-[22px]">
          <EmptyState icon={KeyRound} title={NO_SUB_KEYS_COPY.title} description={NO_SUB_KEYS_COPY.description} radius={14} surface="field" />
        </div>
      </div>
    ),
  },
} satisfies Cards
