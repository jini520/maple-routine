import { MARKET_PERIODS } from '@maple-routine/core/features/market/format'
import { CYCLE_LABEL } from '@maple-routine/core/features/schedule-alert/notification-text'

import { Segment } from '../../../src/components/molecules/Segment'
import type { Cards } from '../../card'

const noop = () => undefined

const CYCLES = ['daily', 'weekly', 'monthly'] as const
const BOSS_TABS = ['weekly', 'monthly'] as const
const BOSS_TAB_LABELS = { weekly: '주간', monthly: '월간' } as const
const VIEWS = ['list', 'board'] as const
const VIEW_LABELS = { list: '목록', board: '보드' } as const

export const cards = {
  Segment: {
    height: 200,
    render: () => (
      <div className="flex flex-col items-start gap-4">
        <Segment label="남은 스케줄 주기" options={CYCLES} selected="daily" onSelect={noop} labelOf={(cycle) => CYCLE_LABEL[cycle]} />
        <Segment label="보스 수입 주기" size="md" options={BOSS_TABS} selected="weekly" onSelect={noop} labelOf={(tab) => BOSS_TAB_LABELS[tab]} />
        <Segment label="보기" size="lg" options={VIEWS} selected="list" onSelect={noop} labelOf={(view) => VIEW_LABELS[view]} />
        <div className="w-[320px]">
          <Segment label="기간" size="card" fill options={MARKET_PERIODS} selected="30일" onSelect={noop} />
        </div>
      </div>
    ),
  },
} satisfies Cards
