import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'
import type { Notice } from '@maple-routine/core/types/notice'

import { NoticeLink } from './NoticeLink'

/** 목록 줄의 틀. 바탕은 쓰는 쪽이 고른다. 공지 · 개발 노트 · 자주 묻는 질문 페이지의 목록이 고른 줄을 다른 바탕으로 칠한다 */
export const NOTICE_LINE_CLASS = 'flex w-full flex-col gap-0.5 rounded-[10px] px-3.5 py-2.5'

/**
 * 목록 창의 글 줄. 제목 한 줄과 발행일이다.
 *
 * @example <NoticeLine notice={notice} onOpenDetail={openDetail} />
 */
export function NoticeLine({ notice, onOpenDetail }: { readonly notice: Notice; readonly onOpenDetail: (notice: Notice) => void }) {
  return (
    <NoticeLink
      notice={notice}
      onOpenDetail={onOpenDetail}
      className={`${NOTICE_LINE_CLASS} bg-field hover:bg-hover`}
    >
      <span className="w-full truncate text-sm font-bold text-text">{noticeDisplayTitle(notice)}</span>
      <span className="text-xs text-text-subtle">{formatNoticeDate(notice.publishedAt)}</span>
    </NoticeLink>
  )
}

/** 받는 동안 글 줄 자리. 막대 폭을 줄마다 달리해 글 줄처럼 보이게 한다 */
const SKELETON_WIDTHS = [440, 360, 300] as const

/** 받는 동안의 글 줄. 글 줄과 같은 높이다 */
export function NoticeLineSkeleton({ index }: { readonly index: number }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[10px] bg-field px-3.5 py-2.5" aria-hidden="true">
      <span className="flex h-5 items-center">
        <span className="h-3 rounded bg-line" style={{ width: SKELETON_WIDTHS[index % SKELETON_WIDTHS.length] }} />
      </span>
      <span className="flex h-[17px] items-center">
        <span className="h-2.5 w-[76px] rounded bg-line" />
      </span>
    </div>
  )
}
