'use client'

import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { findMvpGrade } from '@maple-routine/core/lib/mvp/grades'
import type { MvpGradeEntry } from '@maple-routine/core/lib/mvp/history'
import { ChevronRight } from 'lucide-react'

import { MvpPlate } from './MvpGrade'

/**
 * MVP 등급 이력 타임라인의 한 줄. 앱의 `GradeTimelineRow` 와 같다. 점 · `시작 날짜 부터` · 명패이고, 지금 기록은 채운 점과 `지금`
 * 칩이다. 누를 수 있으면 오른쪽에 화살표가 선다.
 *
 * @example <GradeTimelineRow entry={entry} isNow connector plateHeight={16} onClick={() => edit(entry.startDate)} />
 */
export function GradeTimelineRow({
  entry,
  isNow,
  connector,
  plateHeight,
  onClick,
}: {
  readonly entry: MvpGradeEntry
  readonly isNow: boolean
  /** 아래 줄의 점까지 잇는 선. 마지막 줄은 없다 */
  readonly connector: boolean
  /** 명패 높이. 목록 창의 지금 줄이 16, 이력 타임라인이 15 다 */
  readonly plateHeight: number
  readonly onClick?: () => void
}) {
  const body = (
    <>
      <span className="relative flex h-5 w-3 shrink-0 items-center">
        <span className={`size-3 rounded-full ${isNow ? 'bg-accent' : 'border-2 border-line bg-panel'}`} />
        {/* 줄 사이 여백을 넘어 다음 줄의 점까지 내려간다. */}
        {connector ? <span className="absolute top-[22px] -bottom-[14px] left-[5px] w-0.5 bg-line" /> : null}
      </span>
      <span className="flex min-w-0 flex-1 items-center text-xs">
        <span className="text-text tabular-nums">{formatDayLabel(entry.startDate)}</span>
        <span className="whitespace-pre text-text-muted"> 부터</span>
        {isNow ? <span className="ml-1.5 rounded-full bg-accent-soft px-1.5 text-10 font-bold text-accent-ink">지금</span> : null}
      </span>
      <MvpPlate grade={entry.grade} height={plateHeight} />
      {onClick === undefined ? null : <ChevronRight size={16} strokeWidth={2} className="shrink-0 text-text-muted" aria-hidden="true" />}
    </>
  )

  if (onClick === undefined) return <div className="flex items-center gap-2.5 py-2">{body}</div>
  return (
    <button
      type="button"
      aria-label={`${formatDayLabel(entry.startDate)}부터 ${findMvpGrade(entry.grade)?.name ?? ''} 고치기`}
      onClick={onClick}
      className="flex w-full items-center gap-2.5 py-2 text-left"
    >
      {body}
    </button>
  )
}
