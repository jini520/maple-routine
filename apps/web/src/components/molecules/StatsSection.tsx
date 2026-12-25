import type { ReactNode } from 'react'

/**
 * 통계 카드 판 하나. 앱 `StatsSection` 과 같은 제목 줄(굵은 11 제목 · 제목 옆 글자 · 오른쪽 끝)에 웹 `panel` 판을 입힌다. 한 줄의 카드는
 * 같은 높이로 늘어나므로 본문이 짧으면 아래가 빈다. 제목 옆 글자는 제목 줄에 들지 않으면 자르지 않고 제목 아래 줄로 내려간다.
 *
 * @example <StatsSection title="추이" aside={<span>8주 평균 …</span>} trailing={<Segment … />}>…</StatsSection>
 */
export function StatsSection({
  title,
  aside,
  trailing,
  busy = false,
  children,
}: {
  readonly title: string
  /** 제목 바로 옆에 붙는 작은 글자. 추이의 구간 평균이다 */
  readonly aside?: ReactNode
  readonly trailing?: ReactNode
  /** 읽는 동안의 판인가. 막대만 든 판이라 화면 읽기에 바쁨을 알린다 */
  readonly busy?: boolean
  readonly children: ReactNode
}) {
  return (
    <section aria-label={title} aria-busy={busy || undefined} className="flex h-full min-w-0 flex-col gap-3 rounded-[14px] bg-panel px-4 py-[18px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <h2 className="shrink-0 text-11 font-bold text-text-muted">{title}</h2>
          {aside}
        </div>
        {trailing}
      </div>
      {children}
    </section>
  )
}
