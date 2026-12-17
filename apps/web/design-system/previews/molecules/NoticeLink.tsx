import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'

import { NoticeLink } from '../../../src/components/molecules/NoticeLink'
import type { Cards } from '../../card'
import { demoNotice } from '../../notices'

const noop = () => undefined

const NOTICES = [demoNotice('app'), demoNotice('game'), demoNotice('update')]

export const cards = {
  NoticeLink: {
    height: 130,
    render: () => (
      <div className="flex w-[320px] flex-col">
        {NOTICES.map((notice) => (
          <NoticeLink
            key={notice.id}
            notice={notice}
            onOpenDetail={noop}
            className="group flex w-full items-center gap-2.5 rounded-xl py-[7px] text-xs"
          >
            <span className="min-w-0 flex-1 truncate text-text group-hover:text-accent-ink">{noticeDisplayTitle(notice)}</span>
            <span className="shrink-0 text-text-muted">{formatNoticeDate(notice.publishedAt)}</span>
          </NoticeLink>
        ))}
      </div>
    ),
  },
} satisfies Cards
