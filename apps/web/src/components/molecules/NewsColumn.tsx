import Link from 'next/link'
import type { ReactNode } from 'react'

/** 칸 안의 글 한 줄의 틀. 링크와 단추가 함께 쓴다 */
export const NEWS_LINE_CLASS = 'group flex w-full items-center gap-2.5 rounded-xl py-[7px] text-xs'

/** 글 한 줄의 내용. 왼쪽이 이름, 오른쪽 끝이 날짜다 */
export function NewsLine({ text, date }: { readonly text: string; readonly date: string }) {
  return (
    <>
      <span className="min-w-0 flex-1 truncate text-left text-text group-hover:text-accent-ink">{text}</span>
      <span className="shrink-0 text-text-muted">{date}</span>
    </>
  )
}

/** 제목 줄 끝의 `전체`. 링크와 단추가 함께 쓴다 */
const ALL_CLASS = 'text-xs font-semibold text-accent-ink hover:underline'

/**
 * 비로그인 홈과 더보기에 나란히 서는 칸 하나. 굵은 16 제목과 그 아래의 내용이고, `allHref` 나 `onOpenAll` 을 주면 제목 줄 오른쪽 끝에
 * `전체` 가 선다. `allHref` 는 그 주소로 가는 링크, `onOpenAll` 은 창을 여는 단추다.
 *
 * @example
 * <NewsColumn label="개발 노트" allHref={RELEASE_NOTE_LIST_PATH}>
 *   <Link href={releaseNotePath('1.1.0')} className={NEWS_LINE_CLASS}><NewsLine text="1.1.0" date="2026. 12. 17." /></Link>
 * </NewsColumn>
 */
export function NewsColumn({
  label,
  busy,
  allHref,
  onOpenAll,
  className = '',
  children,
}: {
  readonly label: string
  /** 내용을 받는 중 */
  readonly busy?: boolean
  readonly allHref?: string
  readonly onOpenAll?: () => void
  /** 격자에서 차지하는 칸 */
  readonly className?: string
  readonly children: ReactNode
}) {
  return (
    <section aria-label={label} aria-busy={busy} className={`flex min-w-0 flex-col gap-[3px] ${className}`}>
      <div className="flex items-center gap-1.5 pb-1.5">
        <h2 className="text-base font-bold text-text">{label}</h2>
        <span className="flex-1" />
        {allHref === undefined ? null : (
          <Link href={allHref} className={ALL_CLASS}>
            전체
          </Link>
        )}
        {onOpenAll === undefined ? null : (
          <button type="button" onClick={onOpenAll} className={ALL_CLASS}>
            전체
          </button>
        )}
      </div>
      {children}
    </section>
  )
}
