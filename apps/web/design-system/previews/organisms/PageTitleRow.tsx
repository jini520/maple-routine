import { faqSheetOf, faqsTable } from '@maple-routine/core/lib/faq/faqs'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'

import { Segment } from '../../../src/components/molecules/Segment'
import { PageTitleRow } from '../../../src/components/organisms/PageTitleRow'
import type { Cards } from '../../card'

const noop = () => undefined

const FILTERS = ['전체', '솔로', '파티'] as const

export const cards = {
  PageTitleRow: {
    height: 220,
    width: 1200,
    render: () => (
      <div className="flex flex-col gap-8">
        <PageTitleRow title="보스 스케줄러" faq={faqSheetOf(faqsTable.get(), 'boss')} caption={formatFetchedAt('2026-12-08T12:00:00+09:00')}>
          <Segment label="파티 필터" size="lg" options={FILTERS} selected="전체" onSelect={noop} />
        </PageTitleRow>
        <PageTitleRow title="유틸리티" faq={faqSheetOf(faqsTable.get(), 'utility')} />
        <PageTitleRow title="설정" faq={null} backHref="/settings" />
      </div>
    ),
  },
} satisfies Cards
