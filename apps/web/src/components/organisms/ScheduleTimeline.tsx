'use client'

import type { TimelineDay, TimelineTone } from '@maple-routine/core/features/party-appointments/timeline'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState } from 'react'

/** 눈금 글자를 적는 시 */
const HOUR_LABELS = [0, 6, 12, 18, 24] as const
/** 줄 안에 세로 눈금을 긋는 시 */
const TICKS = [6, 12, 18] as const

/** 막대 색. 다가오는 회차는 주황, 그 밖은 회색이고 끝난 회차는 흐리다. 회색은 앱의 진한 테두리 색 자리다 */
export const BAR_TONE_CLASS: Record<TimelineTone, string> = {
  accent: 'bg-accent',
  normal: 'bg-text-subtle',
  ended: 'bg-text-subtle opacity-50',
}

function percent(fraction: number): string {
  return `${fraction * 100}%`
}

/** 줄 머리. 요일과 날짜이고 오늘은 주황이다 */
function DayLabel({ dateKey, today }: { readonly dateKey: string; readonly today: boolean }) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  return (
    <span className={`flex w-16 shrink-0 items-center phone:w-10 gap-[3px] pt-[5px] ${today ? 'text-accent-ink' : 'text-text'}`}>
      <span className="text-sm font-bold">{WEEKDAY_LABELS[date.getUTCDay()]}</span>
      <span className={`text-xs tabular-nums ${today ? '' : 'text-text-muted'}`}>{date.getUTCDate()}</span>
    </span>
  )
}

/** 하루 한 줄. 0 ~ 24시 칸 위에 회차 막대와 지금 선을 그린다 */
function TimelineRow({ day, today, onPressSegment }: { readonly day: TimelineDay; readonly today: boolean; readonly onPressSegment: (key: string) => void }) {
  return (
    <div className="flex h-[30px]">
      <DayLabel dateKey={day.dateKey} today={today} />
      <div className={`relative mr-2.5 flex-1 rounded-[8px] ${today ? 'bg-accent-soft' : 'bg-field'}`}>
        {TICKS.map((hour) => (
          <span key={hour} aria-hidden="true" className="absolute inset-y-0 w-px bg-hover" style={{ left: percent(hour / 24) }} />
        ))}
        {day.segments.map((segment) => (
          <button
            key={`${segment.key}:${segment.from}`}
            type="button"
            aria-label={`${segment.occurrence.timeKst} 스케줄로 이동`}
            onClick={() => onPressSegment(segment.key)}
            // 30분짜리 회차는 23px 남짓이다. 그보다 짧아도 보이게 바닥 폭을 둔다.
            style={{ left: percent(segment.from), width: percent(segment.to - segment.from), minWidth: 3 }}
            className={`absolute top-1 h-[22px] rounded-[6px] hover:brightness-110 ${BAR_TONE_CLASS[segment.tone]}`}
          />
        ))}
        {day.nowAt === null ? null : (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-accent" style={{ left: percent(day.nowAt) }} />
        )}
      </div>
    </div>
  )
}

/**
 * 목록 보기 위의 시간표 판. 앱의 `ScheduleTimeline` 과 같은 규칙이다. 가로축이 0 ~ 24시인 줄에 회차를 막대로 그린다.
 *
 * 처음에는 오늘 한 줄로 접혀 있고, 펼치면 요일 일곱 줄이다. 접힘은 저장하지 않아 열 때마다 접힌 채로 시작한다. 오늘이 없는 다른 주는 접을
 * 줄이 없어 펼친 채로 보인다. 막대를 누르면 그 회차 카드로 가도록 열쇠를 넘긴다.
 *
 * @example <ScheduleTimeline days={timeline} todayKey={todayKey} onPressSegment={goToCard} />
 */
export function ScheduleTimeline({
  days,
  todayKey,
  onPressSegment,
}: {
  /** 보는 주의 일곱 줄(목 → 수) */
  readonly days: readonly TimelineDay[]
  readonly todayKey: string
  readonly onPressSegment: (key: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const todayDay = days.find((day) => day.dateKey === todayKey)
  const collapsible = todayDay !== undefined
  const shown = collapsible && !expanded ? [todayDay] : days

  return (
    <section aria-label="시간표" className="flex flex-col gap-2 rounded-[24px] bg-panel px-[19px] pt-[18px] pb-[19px] phone:rounded-[20px] phone:p-3">
      <div className="flex items-center">
        <h2 className="flex-1 text-base font-bold text-text">{shown.length > 1 ? '주간 시간표' : '오늘 시간표'}</h2>
        {collapsible ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? '주간 시간표 접기' : '주간 시간표 펼치기'}
            onClick={() => setExpanded((open) => !open)}
            className="flex items-center gap-0.5 text-xs text-text-muted hover:text-text"
          >
            {expanded ? '오늘만' : '주간'}
            {expanded ? <ChevronUp size={14} strokeWidth={2} aria-hidden="true" /> : <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />}
          </button>
        ) : null}
      </div>
      <div aria-hidden="true" className="relative mr-2.5 ml-16 h-[18px] phone:ml-10 text-xs text-text-subtle tabular-nums">
        {HOUR_LABELS.map((hour) => (
          <span key={hour} className="absolute top-0 -translate-x-1/2" style={{ left: percent(hour / 24) }}>
            {hour}
          </span>
        ))}
      </div>
      {shown.map((day) => (
        <TimelineRow key={day.dateKey} day={day} today={day.dateKey === todayKey} onPressSegment={onPressSegment} />
      ))}
    </section>
  )
}
