import type { Notice } from '@maple-routine/core/types/notice'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { usePostedNoticeIds } from '../../features/notices/NoticeFeedProvider'
import { noticeOpenTarget } from '../../features/notices/notice-open'

/**
 * 공지 하나를 누르는 자리. 앱 공지는 그 공지의 페이지로 가는 링크, 넥슨 공지는 넥슨 페이지를 새 탭으로 여는 링크다. 빌드 뒤에 올라와 페이지가
 * 없는 앱 공지만 상세 창을 여는 단추다.
 *
 * 단추가 아니라 링크로 두는 이유: 가운데 단추로 새 탭에 열거나 주소를 복사하는 브라우저 동작이 그대로 되게 하고, 크롤러가 링크를 따라
 * 공지 페이지를 찾게 하려는 것이다. 열 곳이 없는 공지는 누를 수 없는 글로 그린다.
 *
 * @example
 * <NoticeLink notice={notice} onOpenDetail={openDetail} className="flex">…</NoticeLink>
 */
export function NoticeLink({
  notice,
  onOpenDetail,
  className,
  children,
}: {
  readonly notice: Notice
  readonly onOpenDetail: (notice: Notice) => void
  readonly className: string
  readonly children: ReactNode
}) {
  const target = noticeOpenTarget(notice, usePostedNoticeIds())
  if (target.kind === 'page') {
    return (
      <Link href={target.href} className={className}>
        {children}
      </Link>
    )
  }
  if (target.kind === 'external') {
    return (
      <a href={target.href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    )
  }
  if (target.kind === 'detail') {
    return (
      <button type="button" onClick={() => onOpenDetail(notice)} className={`text-left ${className}`}>
        {children}
      </button>
    )
  }
  return <div className={className}>{children}</div>
}
