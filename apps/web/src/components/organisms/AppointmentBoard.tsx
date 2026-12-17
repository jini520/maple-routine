'use client'

import type { TimelineDay } from '@maple-routine/core/features/party-appointments/timeline'
import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import type { PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { AppointmentCharacter } from './AppointmentBossList'
import { OccurrenceCard } from './OccurrenceCard'
import { BAR_TONE_CLASS } from './ScheduleTimeline'

/** 열 폭. 카드 안 폭 280 에 보스 하나인 캐릭터 칸 둘이 한 줄에 선다 */
const LANE_WIDTH = 304
const LANE_GAP = 8
/** 화살표 한 번에 넘기는 폭. 열 하나와 사이 */
export const LANE_STEP = LANE_WIDTH + LANE_GAP
const ARROW_SIZE = 40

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

/**
 * 화살표를 눌렀을 때 넘길 자리. 열 경계에 맞춰 한 열씩 간다. 손으로 반쯤 넘긴 자리에서도 다음 경계로 간다.
 *
 * @param direction 앞 날(-1) · 뒤 날(1)
 */
export function boardStepScroll(scrollLeft: number, direction: -1 | 1, maxScroll: number): number {
  const index = scrollLeft / LANE_STEP
  const target = (direction === 1 ? Math.floor(index + 0.01) + 1 : Math.ceil(index - 0.01) - 1) * LANE_STEP
  return Math.min(Math.max(target, 0), Math.max(maxScroll, 0))
}

/**
 * 화살표의 세로 자리(보드 위끝부터). 보드 중 화면에 보이는 부분의 가운데다. 보드가 화면에 다 들면 보드 가운데, 화면보다 길면 화면 가운데다.
 *
 * @param boardTop 화면 위끝에서 보드 위끝까지
 * @param boardHeight 보드 높이
 * @param viewportHeight 화면 높이
 */
export function boardArrowTop(boardTop: number, boardHeight: number, viewportHeight: number): number {
  const visibleTop = Math.max(boardTop, 0)
  const visibleBottom = Math.min(boardTop + boardHeight, viewportHeight)
  const center = visibleBottom > visibleTop ? (visibleTop + visibleBottom) / 2 - boardTop : boardHeight / 2
  return Math.min(Math.max(center - ARROW_SIZE / 2, 0), Math.max(boardHeight - ARROW_SIZE, 0))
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
      className={`flex shrink-0 flex-col gap-2 rounded-[20px] px-1.5 py-[11px] ${today ? 'bg-accent-soft' : 'bg-panel'}`}
      style={{ width: LANE_WIDTH }}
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

function Arrow({
  icon: Icon,
  label,
  side,
  top,
  disabled,
  onClick,
}: {
  readonly icon: LucideIcon
  readonly label: string
  readonly side: 'left' | 'right'
  readonly top: number
  readonly disabled: boolean
  readonly onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{ top }}
      className={`absolute flex size-10 items-center justify-center rounded-full bg-field text-text enabled:hover:bg-hover disabled:opacity-35 ${
        side === 'left' ? '-left-14' : '-right-14'
      }`}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}

/**
 * 파티 스케줄의 보드 보기. 앱의 `AppointmentBoard` 와 같은 요일 일곱 열(목 → 수)이고, 넓은 화면이라 열이 넷 가까이 보인다.
 *
 * 넘기기는 판 바깥 양옆의 화살표가 한 열씩 하고, 트랙패드로 가로로 밀어도 넘어간다. 스크롤 막대는 숨긴다. 이번 주면 오늘 열이 왼쪽 끝에서
 * 열리고, 다른 주는 목요일부터다. 더 갈 수 없는 쪽 화살표는 흐리게 막힌다.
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
  const boardRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const [arrowTop, setArrowTop] = useState(0)
  const weekKey = days[0]?.dateKey

  const readEdges = useCallback(() => {
    const scroller = scrollerRef.current
    if (scroller === null) return
    const max = scroller.scrollWidth - scroller.clientWidth
    setEdges({ start: scroller.scrollLeft <= 1, end: scroller.scrollLeft >= max - 1 })
  }, [])

  // 주를 옮기면 그 주의 처음 자리(오늘 열 또는 목요일)에서 연다.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (scroller === null) return
    scroller.scrollLeft = boardStartScroll(days, todayKey, scroller.scrollWidth - scroller.clientWidth)
    readEdges()
    // 같은 주에서 1분마다 다시 그릴 때는 넘긴 자리를 두어야 해서 주로만 다시 정한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekKey])

  // 화살표는 보드 중 보이는 부분의 가운데에 선다. 페이지를 내리거나 창 크기가 바뀌거나 카드가 늘어 보드 높이가 바뀌면 다시 잰다.
  useEffect(() => {
    const board = boardRef.current
    if (board === null) return
    const place = () => {
      const rect = board.getBoundingClientRect()
      setArrowTop(boardArrowTop(rect.top, rect.height, window.innerHeight))
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(board)
    window.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [])

  function step(direction: -1 | 1): void {
    const scroller = scrollerRef.current
    if (scroller === null) return
    const left = boardStepScroll(scroller.scrollLeft, direction, scroller.scrollWidth - scroller.clientWidth)
    scroller.scrollTo({ left, behavior: 'smooth' })
  }

  return (
    <div ref={boardRef} className="relative">
      <div
        ref={scrollerRef}
        onScroll={readEdges}
        className="flex items-start gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {days.map((day) => (
          <Lane
            key={day.dateKey}
            day={day}
            today={day.dateKey === todayKey}
            todayKey={todayKey}
            nowMs={nowMs}
            characters={characters}
            onPressOccurrence={onPressOccurrence}
          />
        ))}
      </div>
      <Arrow icon={ChevronLeft} label="앞 날" side="left" top={arrowTop} disabled={edges.start} onClick={() => step(-1)} />
      <Arrow icon={ChevronRight} label="뒤 날" side="right" top={arrowTop} disabled={edges.end} onClick={() => step(1)} />
    </div>
  )
}
