/**
 * 공지를 누르면 무엇을 여는지. 앱 공지는 그 공지의 페이지, 넥슨 공지는 넥슨 페이지를 새 탭으로 연다. 마지막 웹 배포 뒤에 올라와 페이지가 없는
 * 앱 공지만 상세 창을 연다.
 *
 * 넥슨 공지에 상세 창이 없는 이유: 서버는 썬데이 메이플 밖의 넥슨 본문을 받지 않고, 키 없는 웹은 넥슨을 부르지 않는다.
 */
import type { Notice } from '@maple-routine/core/types/notice'

import { noticePath } from '../../navigation/post-paths'

export type NoticeOpenTarget =
  | { readonly kind: 'page'; readonly href: string }
  | { readonly kind: 'detail' }
  | { readonly kind: 'external'; readonly href: string }
  /** 열 곳이 없다. 줄은 누를 수 없는 글로 그린다 */
  | { readonly kind: 'none' }

/**
 * `http` · `https` 주소인지. 서버가 준 주소를 그대로 링크에 넣으므로, `javascript:` 같은 주소가 와도 누를 수 없게 거른다.
 */
export function isWebLink(href: string): boolean {
  try {
    const { protocol } = new URL(href)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * @param posted 빌드할 때 페이지로 구운 앱 공지의 id
 * @example noticeOpenTarget(notice, usePostedNoticeIds()).kind === 'detail'
 */
export function noticeOpenTarget(notice: Notice, posted: ReadonlySet<string>): NoticeOpenTarget {
  if (notice.kind === 'app') return posted.has(notice.id) ? { kind: 'page', href: noticePath(notice.id) } : { kind: 'detail' }
  return notice.link !== undefined && isWebLink(notice.link) ? { kind: 'external', href: notice.link } : { kind: 'none' }
}
