import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { emptyNoticeText, NOTICE_KIND_LABELS, noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'

import { latestNotices, NOTICE_FAILED_TEXT, type KindFeed, type NoticeFeed } from '../../features/notices/notice-feed'
import { NoticeLink } from '../molecules/NoticeLink'

/** 한 블록에 세 칸으로 놓는 글 분류. 차례가 곧 칸의 차례다 */
const COLUMNS = ['app', 'game', 'update'] as const satisfies readonly NoticeKind[]

/** 칸마다 보이는 최근 글 수 */
export const LANDING_NOTICE_LINES = 3

export interface LandingNoticesProps {
  readonly feed: NoticeFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onOpenList: (kind: NoticeKind) => void
}

/**
 * 비로그인 홈의 공지 블록. NOTICE · 공지 사항 · 업데이트를 한 줄에 세 칸으로 두고 칸마다 최근 글 세 줄까지 보인다.
 *
 * @example
 * <LandingNotices feed={feed} onOpenDetail={openDetail} onOpenList={openList} />
 */
export function LandingNotices({ feed, onOpenDetail, onOpenList }: LandingNoticesProps) {
  return (
    <div className="grid grid-cols-3 gap-[38px] mid:grid-cols-1 mid:gap-8 phone:grid-cols-1 phone:gap-8">
      {COLUMNS.map((kind) => (
        <NoticeColumn key={kind} kind={kind} feed={feed[kind]} onOpenDetail={onOpenDetail} onOpenList={onOpenList} />
      ))}
    </div>
  )
}

function NoticeColumn({
  kind,
  feed,
  onOpenDetail,
  onOpenList,
}: {
  readonly kind: NoticeKind
  readonly feed: KindFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onOpenList: (kind: NoticeKind) => void
}) {
  const label = NOTICE_KIND_LABELS[kind]
  return (
    <section aria-label={label} aria-busy={feed.status === 'loading'} className="flex min-w-0 flex-col gap-[3px]">
      <div className="flex items-center gap-1.5 pb-1.5">
        <h2 className="text-base font-bold text-text">{label}</h2>
        <span className="flex-1" />
        <button type="button" onClick={() => onOpenList(kind)} className="text-xs font-semibold text-accent-ink hover:underline">
          전체
        </button>
      </div>
      <ColumnBody label={label} feed={feed} onOpenDetail={onOpenDetail} />
    </section>
  )
}

function ColumnBody({
  label,
  feed,
  onOpenDetail,
}: {
  readonly label: string
  readonly feed: KindFeed
  readonly onOpenDetail: (notice: Notice) => void
}) {
  if (feed.status === 'loading') {
    return Array.from({ length: LANDING_NOTICE_LINES }, (_, index) => <LineSkeleton key={index} />)
  }
  if (feed.status === 'failed') return <p className="py-[7px] text-xs text-text-muted">{NOTICE_FAILED_TEXT}</p>
  if (feed.notices.length === 0) return <p className="py-[7px] text-xs text-text-muted">{emptyNoticeText(label)}</p>

  return latestNotices(feed.notices, LANDING_NOTICE_LINES).map((notice) => (
    <NoticeLink
      key={notice.id}
      notice={notice}
      onOpenDetail={onOpenDetail}
      className="group flex w-full items-center gap-2.5 rounded-xl py-[7px] text-xs"
    >
      <span className="min-w-0 flex-1 truncate text-text group-hover:text-accent-ink">{noticeDisplayTitle(notice)}</span>
      <span className="shrink-0 text-text-muted">{formatNoticeDate(notice.publishedAt)}</span>
    </NoticeLink>
  ))
}

/** 받는 동안의 글 줄. 글 줄과 같은 높이다 */
function LineSkeleton() {
  return (
    <div className="flex h-[31px] items-center gap-2.5" aria-hidden="true">
      <span className="h-3 flex-1 rounded bg-field" />
      <span className="h-3 w-[62px] rounded bg-field" />
    </div>
  )
}
