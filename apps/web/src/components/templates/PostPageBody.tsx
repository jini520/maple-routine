import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { NOTICE_LINE_CLASS } from '../molecules/NoticeLine'
import { PageTitleRow } from '../organisms/PageTitleRow'

/** 목록의 한 줄. 글 주소로 가는 링크다 */
export interface PostRow {
  readonly href: string
  readonly title: string
  /** 제목 아래 작은 한 줄(날짜). 없으면 줄을 두지 않는다 */
  readonly sub?: string
}

const BELOW_WIDE_HIDDEN = 'mid:hidden phone:hidden'

/** 고른 줄의 바탕. 1024 미만의 목록 주소에는 편 글이 없어서, 그 폭에서는 다른 줄과 같은 바탕으로 둔다 */
const SELECTED_ROW = {
  list: 'bg-accent-soft mid:bg-field mid:hover:bg-hover phone:bg-field phone:hover:bg-hover',
  post: 'bg-accent-soft',
} as const

/**
 * 공지 · 개발 노트 · 자주 묻는 질문 페이지의 본문. 넓은 폭은 제목 줄 아래에 왼쪽 360 목록과 오른쪽 고른 글의 두 열이다. 1024 미만은 목록
 * 주소(`mode="list"`)에 목록만, 글 주소(`mode="post"`)에 `←` 와 글 제목의 제목 줄과 글만 둔다.
 *
 * 폭 구간은 첫 그림 전에 문서에 걸리는 `data-frame` 이라, 두 모양을 모두 구워 두고 `mid:` · `phone:` 로 감춘다. 브라우저에서 폭을 재서 고르면
 * 구운 HTML 에 한 모양만 있어 크롤러와 첫 그림이 다른 모양을 본다.
 *
 * 목록의 고른 줄은 MASPI 목록처럼 `accent-soft` 바탕이고(1024 미만의 목록 주소는 빼고), 오른쪽 글은 `panel` 카드다. 넓은 폭의 목록 주소도 고른 글을 펴서, 그 페이지의
 * 대표 주소는 그 글의 주소다.
 *
 * @example <PostPageBody faq={faq} {...body} />
 */
export function PostPageBody({
  title,
  faq,
  listHref,
  rows,
  selectedHref,
  mode,
  postTitle,
  showHeading = true,
  listLead,
  children,
}: {
  /** 넓은 폭의 제목 줄 */
  readonly title: string
  readonly faq: FaqSheetContent | null
  /** 목록 주소. 1024 미만의 글 주소에서 `←` 가 간다 */
  readonly listHref: string
  readonly rows: readonly PostRow[]
  /** 오른쪽에 펴는 글의 주소. 목록에서 그 줄을 고른다 */
  readonly selectedHref: string
  readonly mode: 'list' | 'post'
  /** 펴는 글의 제목. 넓은 폭의 카드 머리와 1024 미만의 글 주소 제목 줄이다 */
  readonly postTitle: string
  /** 넓은 폭의 카드 머리에 제목을 둔다. 개발 노트는 카드에 버전 줄이 있어 두지 않는다 */
  readonly showHeading?: boolean
  /** 목록 맨 위에 더할 줄(빌드 뒤에 올라온 공지) */
  readonly listLead?: ReactNode
  readonly children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <header className={mode === 'post' ? BELOW_WIDE_HIDDEN : ''}>
        <PageTitleRow title={title} faq={faq} />
      </header>
      {mode === 'post' ? (
        <header className="hidden mid:block phone:block">
          <PageTitleRow title={postTitle} faq={faq} backHref={listHref} />
        </header>
      ) : null}
      <div className="grid grid-cols-[360px_minmax(0,1fr)] items-start gap-6 mid:grid-cols-1 phone:grid-cols-1">
        <nav aria-label={`${title} 목록`} className={`flex flex-col gap-1 ${mode === 'post' ? BELOW_WIDE_HIDDEN : ''}`}>
          {listLead}
          {rows.map((row) => {
            const selected = row.href === selectedHref
            return (
              <Link
                key={row.href}
                href={row.href}
                aria-current={selected ? 'page' : undefined}
                className={`${NOTICE_LINE_CLASS} ${selected ? SELECTED_ROW[mode] : 'bg-field hover:bg-hover'}`}
              >
                <span className="w-full truncate text-sm font-bold text-text">{row.title}</span>
                {row.sub === undefined ? null : <span className="text-xs text-text-subtle">{row.sub}</span>}
              </Link>
            )
          })}
        </nav>
        <article
          className={`flex min-w-0 flex-col gap-3 rounded-[14px] bg-panel p-6 mid:rounded-none mid:bg-transparent mid:p-0 phone:rounded-none phone:bg-transparent phone:p-0 ${mode === 'list' ? BELOW_WIDE_HIDDEN : ''}`}
        >
          {showHeading ? <h2 className={`text-base font-bold text-text ${BELOW_WIDE_HIDDEN}`}>{postTitle}</h2> : null}
          {children}
        </article>
      </div>
    </div>
  )
}
