import type { DetailBody } from '../../features/notices/notice-detail'
import { NoticeBlocks } from './NoticeBlocks'

/**
 * 앱 공지 하나의 본문. 받은 본문 블록 · 평문 · 받는 중이나 실패의 안내 가운데 `detailBody` 가 고른 것이다. 상세 창과 공지 페이지가 함께 쓴다.
 *
 * @example <NoticeDetailBody body={detailBody(notice.body, lookup)} />
 */
export function NoticeDetailBody({ body }: { readonly body: DetailBody }) {
  if (body.kind === 'blocks') return <NoticeBlocks blocks={body.blocks} />
  if (body.kind === 'text') return <p className="text-sm whitespace-pre-line text-text">{body.text}</p>
  return <p className="py-14 text-center text-sm text-text-muted">{body.text}</p>
}
