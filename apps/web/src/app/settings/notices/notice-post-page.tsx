import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'
import type { Notice } from '@maple-routine/core/types/notice'

import { NoticeDetailBody } from '../../../components/molecules/NoticeDetailBody'
import { detailBody } from '../../../features/notices/notice-detail'
import { NOTICE_LIST_PATH, noticePath } from '../../../navigation/post-paths'
import { PostPageHost } from '../post-page-host'
import { LaterNoticeRows } from './later-notice-rows'

/**
 * NOTICE 페이지. 빌드할 때 받은 앱 공지의 목록과 `notice` 의 날짜 · 본문이다. 본문은 상세 창과 같은 부품이다.
 *
 * @example <NoticePostPage notices={notices} notice={notices[0]} mode="list" />
 */
export function NoticePostPage({ notices, notice, mode }: { readonly notices: readonly Notice[]; readonly notice: Notice; readonly mode: 'list' | 'post' }) {
  return (
    <PostPageHost
      title="NOTICE"
      faqKey={mode === 'list' ? 'settings-notices' : 'settings-notice-detail'}
      listHref={NOTICE_LIST_PATH}
      rows={notices.map((one) => ({ href: noticePath(one.id), title: noticeDisplayTitle(one), sub: formatNoticeDate(one.publishedAt) }))}
      selectedHref={noticePath(notice.id)}
      mode={mode}
      postTitle={noticeDisplayTitle(notice)}
      listLead={<LaterNoticeRows />}
    >
      <p className="text-xs text-text-muted">{formatNoticeDate(notice.publishedAt)}</p>
      <NoticeDetailBody body={detailBody(notice.body, { status: 'found', notice })} />
    </PostPageHost>
  )
}
