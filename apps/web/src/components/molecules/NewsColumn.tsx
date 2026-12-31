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

/**
 * 비로그인 홈과 더보기에 나란히 서는 칸 하나. 굵은 16 제목과 그 아래의 내용이고, `onOpenAll` 을 주면 제목 줄 오른쪽 끝에 `전체` 가 선다.
 *
 * @example
 * <NewsColumn label="개발 노트" onOpenAll={() => onOpenReleaseNotes(null)}>
 *   <button type="button" className={NEWS_LINE_CLASS}><NewsLine text="1.1.0" date="2026. 12. 17." /></button>
 * </NewsColumn>
 */
export function NewsColumn({
  label,
  busy,
  onOpenAll,
  className = '',
  children,
}: {
  readonly label: string
  /** 내용을 받는 중 */
  readonly busy?: boolean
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
        {onOpenAll === undefined ? null : (
          <button type="button" onClick={onOpenAll} className="text-xs font-semibold text-accent-ink hover:underline">
            전체
          </button>
        )}
      </div>
      {children}
    </section>
  )
}
