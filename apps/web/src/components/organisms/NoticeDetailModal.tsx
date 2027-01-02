import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'
import type { Notice } from '@maple-routine/core/types/notice'

import { detailBody, type DetailLookup } from '../../features/notices/notice-detail'
import { NoticeDetailBody } from '../molecules/NoticeDetailBody'
import { WebModal } from './WebModal'

/**
 * 앱 공지 상세 창. 제목 · 발행일 · 본문이다.
 *
 * 목록에서 받은 공지로 먼저 열고, 본문 블록이 오면 바꿔 그린다. 받는 동안과 받지 못했을 때는 목록의 평문을 그린다.
 *
 * @example
 * <NoticeDetailModal notice={notice} lookup={{ status: 'loading' }} onClose={close} />
 */
export function NoticeDetailModal({
  notice,
  lookup,
  onClose,
}: {
  readonly notice: Notice
  readonly lookup: DetailLookup
  readonly onClose: () => void
}) {
  const shown = lookup.status === 'found' ? lookup.notice : notice
  return (
    <WebModal title={noticeDisplayTitle(shown)} width={720} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-xs text-text-muted">{formatNoticeDate(shown.publishedAt)}</p>
        <NoticeDetailBody body={detailBody(notice.body, lookup)} />
      </div>
    </WebModal>
  )
}
