'use client'

import { NoticeLine } from '../../../components/molecules/NoticeLine'
import { useNoticeFeed, usePostedNoticeIds } from '../../../features/notices/NoticeFeedProvider'
import { useNoticeModal } from '../../site-notice-modals'

/**
 * NOTICE 목록 맨 위에 더하는 줄. 마지막 웹 배포 뒤에 올라와 페이지가 없는 앱 공지이고, 누르면 상세 창을 연다. 사이트를 연 뒤 받은 소식에서
 * 고르므로 구운 HTML 에는 없다.
 */
export function LaterNoticeRows() {
  const feed = useNoticeFeed()
  const posted = usePostedNoticeIds()
  const { openDetail } = useNoticeModal()
  if (feed.app.status !== 'ready') return null
  return feed.app.notices
    .filter(({ id }) => !posted.has(id))
    .map((notice) => <NoticeLine key={notice.id} notice={notice} onOpenDetail={openDetail} />)
}
