import { emptyNoticeText, NOTICE_KIND_LABELS } from '@maple-routine/core/features/notice/notice-display'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'

import { BANNER_NOTICE_KINDS, latestNotices, NOTICE_FAILED_TEXT, type KindFeed } from '../../features/notices/notice-feed'
import { NoticeBannerCard, NoticeBannerCardSkeleton } from '../molecules/NoticeBannerCard'
import { NoticeLine, NoticeLineSkeleton } from '../molecules/NoticeLine'
import { WebModal } from './WebModal'

/** 받는 동안 세우는 자리 수. 창이 한 번에 비지 않을 만큼이다 */
const SKELETON_LINES = 6
const SKELETON_CARDS = 4

/**
 * 분류 하나의 목록 창. 공지 · 업데이트는 글 줄, 이벤트 · 캐시샵은 두 열 카드다.
 *
 * @example
 * <NoticeListModal kind="app" feed={feed.app} onOpenDetail={openDetail} onClose={close} />
 */
export function NoticeListModal({
  kind,
  feed,
  onOpenDetail,
  onClose,
}: {
  readonly kind: NoticeKind
  readonly feed: KindFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onClose: () => void
}) {
  const label = NOTICE_KIND_LABELS[kind]
  return (
    <WebModal title={label} width={720} onClose={onClose}>
      <ListBody kind={kind} label={label} feed={feed} onOpenDetail={onOpenDetail} />
    </WebModal>
  )
}

function ListBody({
  kind,
  label,
  feed,
  onOpenDetail,
}: {
  readonly kind: NoticeKind
  readonly label: string
  readonly feed: KindFeed
  readonly onOpenDetail: (notice: Notice) => void
}) {
  const banner = BANNER_NOTICE_KINDS.includes(kind)
  if (feed.status === 'failed') return <ListMessage text={NOTICE_FAILED_TEXT} />
  if (feed.status === 'ready' && feed.notices.length === 0) return <ListMessage text={emptyNoticeText(label)} />

  if (banner) {
    return (
      <div className="grid grid-cols-2 gap-3" aria-busy={feed.status === 'loading'}>
        {feed.status === 'loading'
          ? Array.from({ length: SKELETON_CARDS }, (_, index) => <NoticeBannerCardSkeleton key={index} kind={kind} />)
          : latestNotices(feed.notices, feed.notices.length).map((notice) => (
              <NoticeBannerCard key={notice.id} notice={notice} onOpenDetail={onOpenDetail} />
            ))}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1" aria-busy={feed.status === 'loading'}>
      {feed.status === 'loading'
        ? Array.from({ length: SKELETON_LINES }, (_, index) => <NoticeLineSkeleton key={index} index={index} />)
        : latestNotices(feed.notices, feed.notices.length).map((notice) => (
            <NoticeLine key={notice.id} notice={notice} onOpenDetail={onOpenDetail} />
          ))}
    </div>
  )
}

function ListMessage({ text }: { readonly text: string }) {
  return <p className="py-14 text-center text-sm text-text-muted">{text}</p>
}
