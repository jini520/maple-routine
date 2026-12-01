/**
 * 공지를 누르면 무엇을 여는지. 앱 공지는 상세 창, 넥슨 공지는 넥슨 페이지를 새 탭으로 연다.
 *
 * 넥슨 공지에 상세 창이 없는 이유: 서버는 썬데이 메이플 밖의 넥슨 본문을 받지 않고, 키 없는 웹은 넥슨을 부르지 않는다.
 */
import type { Notice } from '@maple-routine/core/types/notice'

export type NoticeOpenTarget =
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

/** @example noticeOpenTarget(notice).kind === 'detail' */
export function noticeOpenTarget(notice: Notice): NoticeOpenTarget {
  if (notice.kind === 'app') return { kind: 'detail' }
  return notice.link !== undefined && isWebLink(notice.link) ? { kind: 'external', href: notice.link } : { kind: 'none' }
}
