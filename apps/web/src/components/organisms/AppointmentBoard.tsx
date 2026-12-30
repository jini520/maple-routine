'use client'

import type { TimelineDay } from '@maple-routine/core/features/party-appointments/timeline'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import type { PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { SideScroller } from '../molecules/SideScroller'
import type { AppointmentCharacter } from './AppointmentBossList'
import { OccurrenceCard } from './OccurrenceCard'
import { BAR_TONE_CLASS } from './ScheduleTimeline'

/** 열 폭. 카드 안 폭 280 에 보스 하나인 캐릭터 칸 둘이 한 줄에 선다 */
const LANE_WIDTH = 304
const LANE_GAP = 8
/** 화살표 한 번에 넘기는 폭. 열 하나와 사이 */
export const LANE_STEP = LANE_WIDTH + LANE_GAP
/** 좁은 폭에서 오늘 열로 열 때 앞 열이 보이는 폭. 앱과 같다 */
const LEFT_PEEK = 20

function percent(fraction: number): string {
  return `${fraction * 100}%`
}

/** 그 날 시작한 회차. 자정을 넘어 이어진 부분은 막대로만 서고 카드는 시작한 날에만 있다 */
export function startedOn(day: TimelineDay): PartyAppointmentOccurrence[] {
  return day.segments.filter((segment) => segment.occurrence.dateKey === day.dateKey).map((segment) => segment.occurrence)
}

/**
 * 주를 열 때 보드를 넘겨 둘 자리. 이번 주면 오늘 열이 왼쪽 끝에 오고, 다른 주는 목요일부터다. 끝을 넘으면 끝에 멈춘다.
 *
 * @param maxScroll 보드를 넘길 수 있는 가장 먼 자리
 */
export function boardStartScroll(days: readonly TimelineDay[], todayKey: string, maxScroll: number): number {
  const todayIndex = days.findIndex((day) => day.dateKey === todayKey)
  return Math.min(Math.max(todayIndex, 0) * LANE_STEP, Math.max(maxScroll, 0))
}

/** 열 머리 아래의 0 ~ 24시 줄. 목록 보기 시간표와 같은 막대와 지금 선이다 */
function DayStrip({ day }: { readonly day: TimelineDay }) {
  return (
    <span aria-hidden="true" className="relative h-2 w-full overflow-hidden rounded-[4px] bg-field">
      {day.segments.map((segment) => (
        <span
          key={`${segment.key}:${segment.from}`}
          // 30분짜리 회차는 열 폭에서 6px 이 안 된다. 그보다 짧아도 보이게 바닥 폭을 둔다.
          style={{ left: percent(segment.from), width: percent(segment.to - segment.from), minWidth: 3 }}
          className={`absolute inset-y-0 ${BAR_TONE_CLASS[segment.tone]}`}
        />
      ))}
      {day.nowAt === null ? null : <span className="absolute inset-y-0 -ml-px w-0.5 bg-accent-ink" style={{ left: percent(day.nowAt) }} />}
    </span>
  )
}

function Lane({
  day,
  today,
  todayKey,
  nowMs,
  characters,
  onPressOccurrence,
}: {
  readonly day: TimelineDay
  readonly today: boolean
  readonly todayKey: string
  readonly nowMs: number
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  readonly onPressOccurrence: (occurrence: PartyAppointmentOccurrence) => void
}) {
  const occurrences = startedOn(day)
  const date = new Date(`${day.dateKey}T00:00:00Z`)
  return (
    <section
      aria-label={`${WEEKDAY_LABELS[date.getUTCDay()]}요일`}
      // 좁은 폭의 열은 앱과 같은 292 이고, 화면이 328 보다 좁으면 오늘 열이 잘리지 않게 줄인다.
      className={`flex w-[304px] shrink-0 flex-col gap-2 rounded-[20px] px-1.5 py-[11px] phone:w-[min(292px,calc(100vw-36px))] ${today ? 'bg-accent-soft' : 'bg-panel'}`}
    >
      <div className="flex items-center gap-[5px] px-1.5">
        <span className={`text-base font-bold ${today ? 'text-accent-ink' : 'text-text'}`}>{WEEKDAY_LABELS[date.getUTCDay()]}</span>
        <span className="text-xs text-text-muted tabular-nums">{`${date.getUTCMonth() + 1}/${date.getUTCDate()}`}</span>
        {today ? <span className="rounded-full bg-accent px-1.5 py-px text-xs font-bold text-on-accent">오늘</span> : null}
        <span className="flex-1" />
        {occurrences.length === 0 ? null : <span className="text-xs text-text-muted tabular-nums">{occurrences.length}개</span>}
      </div>
      <DayStrip day={day} />
      {occurrences.length === 0 ? (
        <p className="py-5 text-center text-xs text-text-muted">스케줄 없음</p>
      ) : (
        occurrences.map((occurrence) => (
          <OccurrenceCard
            key={`${occurrence.appointment.id}:${occurrence.dateKey}`}
            occurrence={occurrence}
            characters={characters}
            nowMs={nowMs}
            todayKey={todayKey}
            variant="board"
            onClick={() => onPressOccurrence(occurrence)}
          />
        ))
      )}
    </section>
  )
}

/** 좁은 폭의 보드 띠. 화살표 없이 손으로 넘기고 열이 화면 끝까지 이어진다. `startKey` 가 바뀔 때만 처음 자리로 넘긴다 */
function SwipeTrack({ todayIndex, startKey, children }: { readonly todayIndex: number; readonly startKey?: string; readonly children: ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const track = trackRef.current
    const lane = track?.firstElementChild
    if (track === null || !(lane instanceof HTMLElement)) return
    track.scrollLeft = todayIndex <= 0 ? 0 : todayIndex * (lane.offsetWidth + LANE_GAP) - LEFT_PEEK
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey])
  return (
    <div ref={trackRef} className="-mx-4 flex items-start gap-2 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {children}
    </div>
  )
}

/**
 * 파티 스케줄의 보드 보기. 앱의 `AppointmentBoard` 와 같은 요일 일곱 열(목 → 수)이고, 넓은 화면이라 열이 넷 가까이 보인다.
 *
 * 넘기기는 판 바깥 양옆의 화살표가 한 열씩 하고, 트랙패드로 가로로 밀어도 넘어간다. 스크롤 막대는 숨긴다. 이번 주면 오늘 열이 왼쪽 끝에서
 * 열리고, 다른 주는 목요일부터다. 더 갈 수 없는 쪽 화살표는 흐리게 막힌다.
 *
 * 좁은 폭은 화살표 없이 손으로 넘긴다. 왼쪽에 열이 더 있는 것이 보이게 오늘 열 앞의 열을 조금 남기고 연다.
 *
 * @example <AppointmentBoard days={timeline} todayKey={todayKey} nowMs={nowMs} characters={characters} onPressOccurrence={open} />
 */
export function AppointmentBoard({
  days,
  todayKey,
  nowMs,
  characters,
  onPressOccurrence,
}: {
  /** 보는 주의 일곱 줄(목 → 수). 카드는 시작한 날 열에만 선다 */
  readonly days: readonly TimelineDay[]
  readonly todayKey: string
  readonly nowMs: number
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  readonly onPressOccurrence: (occurrence: PartyAppointmentOccurrence) => void
}) {
  const phone = useFrame() === 'phone'
  const lanes = days.map((day) => (
    <Lane
      key={day.dateKey}
      day={day}
      today={day.dateKey === todayKey}
      todayKey={todayKey}
      nowMs={nowMs}
      characters={characters}
      onPressOccurrence={onPressOccurrence}
    />
  ))
  // 주를 옮기면 그 주의 처음 자리(오늘 열 또는 목요일)에서 연다. 같은 주에서 1분마다 다시 그릴 때는 넘긴 자리를 둔다.
  if (phone) {
    return (
      <SwipeTrack todayIndex={days.findIndex((day) => day.dateKey === todayKey)} startKey={days[0]?.dateKey}>
        {lanes}
      </SwipeTrack>
    )
  }
  return (
    <SideScroller
      labels={{ prev: '앞 날', next: '뒤 날' }}
      stepOf={() => LANE_STEP}
      startScroll={(maxScroll) => boardStartScroll(days, todayKey, maxScroll)}
      startKey={days[0]?.dateKey}
      className="flex items-start gap-2"
    >
      {lanes}
    </SideScroller>
  )
}
