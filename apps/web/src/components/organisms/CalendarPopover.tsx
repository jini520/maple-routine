'use client'

import { buildCalendarMonth, formatDayLabel, getAdjacentMonthKey, monthKeyOf, WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { fixedFrameOf, type FixedFrame } from '../../lib/fixed-frame'
import { Spinner } from '../atoms/Spinner'

/** 앱의 팝오버와 같은 폭 */
const WIDTH = 248
/** 알약과 팝오버 사이 */
const GAP = 6

/**
 * 날짜를 고르는 달력 팝오버. 앱의 `CalendarPopover` 와 같은 규칙이다. 날을 눌러도 안에서만 칠하고 `확인` 을 눌러야 내보낸다. 바깥을
 * 누르거나 Esc 를 누르면 고른 것을 버리고 닫는다. 고를 수 있는 범위 밖의 날은 흐리고, 범위 밖의 달로는 넘어가지 않는다.
 *
 * 연 알약 아래에 화면 기준으로 띄운다. 창 안의 스크롤 상자가 팝오버를 자르지 않게 하려는 것이다. 자리는 판의 기준 상자(`fixedFrameOf`)
 * 안에서 센다.
 *
 * @example
 * {rect === null ? null : <CalendarPopover anchor={pillRef} anchorRect={rect} selected={start} min={floor} max={today} onConfirm={pick} onClose={close} />}
 */
export function CalendarPopover({
  anchor,
  anchorRect,
  selected,
  min,
  max,
  align = 'end',
  busy = false,
  onConfirm,
  onClose,
}: {
  /** 바깥 누르기를 가를 알약 */
  readonly anchor: RefObject<HTMLElement | null>
  /** 연 순간의 알약 자리. 연 쪽이 누를 때 잰다 */
  readonly anchorRect: Pick<DOMRect, 'left' | 'right' | 'bottom'>
  readonly selected: string
  readonly min: string
  readonly max: string
  /** 알약의 어느 끝에 맞추는가. 넓은 타일 아래에서는 왼쪽 끝(`start`)이다 */
  readonly align?: 'start' | 'end'
  /** 고른 날의 저장을 기다리는 중. `확인` 이 글자 대신 스피너를 그리고 눌리지 않는다 */
  readonly busy?: boolean
  readonly onConfirm: (dateKey: string) => void
  readonly onClose: () => void
}) {
  const [pending, setPending] = useState(selected)
  const [monthKey, setMonthKey] = useState(() => monthKeyOf(selected))
  const box = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState<Pick<FixedFrame, 'left' | 'top'>>({ left: 0, top: 0 })
  useLayoutEffect(() => {
    if (box.current !== null) setFrame(fixedFrameOf(box.current))
  }, [])
  // 알약의 끝에 맞추고, 화면 밖으로 나가지 않게 한다.
  const left = Math.max(8, (align === 'start' ? anchorRect.left : anchorRect.right - WIDTH) - frame.left)
  const top = anchorRect.bottom + GAP - frame.top

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (box.current?.contains(target) === true || anchor.current?.contains(target) === true) return
      onClose()
    }
    // 창의 Esc 보다 먼저 받아 팝오버만 닫는다.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      onClose()
    }
    // 연 뒤에 창이 굴러가면 알약과 떨어진 채 남는다. 굴리면 닫는다.
    const onScroll = (event: Event) => {
      if (box.current?.contains(event.target as Node) !== true) onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [anchor, onClose])

  const weeks = buildCalendarMonth(monthKey)
  const previousMonth = getAdjacentMonthKey(monthKey, -1)
  const nextMonth = getAdjacentMonthKey(monthKey, 1)
  const canGoPrevious = previousMonth >= monthKeyOf(min)
  const canGoNext = nextMonth <= monthKeyOf(max)

  return (
    <div
      ref={box}
      role="dialog"
      aria-label="날짜 고르기"
      className="fixed z-[55] flex flex-col rounded-[12px] bg-popover p-3 shadow-[0_8px_24px_rgba(0,0,0,0.16)]"
      style={{ width: WIDTH, left, top }}
    >
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          aria-label="지난달"
          disabled={!canGoPrevious}
          onClick={() => setMonthKey(previousMonth)}
          className="text-text-muted disabled:text-text-subtle disabled:opacity-40"
        >
          <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <span className="text-xs font-bold text-text tabular-nums">{monthKey.replace('-', '년 ')}월</span>
        <button
          type="button"
          aria-label="다음달"
          disabled={!canGoNext}
          onClick={() => setMonthKey(nextMonth)}
          className="text-text-muted disabled:text-text-subtle disabled:opacity-40"
        >
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <div className="flex">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="flex-1 text-center text-xs text-text-muted">
            {label}
          </span>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]?.dateKey} className="flex">
          {week.map((day) => {
            const selectable = day.dateKey >= min && day.dateKey <= max
            const isSelected = day.dateKey === pending
            return (
              <button
                key={day.dateKey}
                type="button"
                aria-label={day.dateKey}
                aria-pressed={isSelected}
                disabled={!selectable}
                onClick={() => setPending(day.dateKey)}
                className="flex h-7 flex-1 items-center justify-center"
              >
                <span
                  className={`flex size-6 items-center justify-center rounded-full text-xs tabular-nums ${
                    isSelected ? 'bg-accent font-semibold text-on-accent' : selectable ? 'text-text hover:bg-hover' : 'text-text-subtle'
                  }`}
                >
                  {day.day}
                </span>
              </button>
            )
          })}
        </div>
      ))}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="shrink truncate text-xs font-bold text-text tabular-nums">{formatDayLabel(pending)}</span>
        <button
          type="button"
          disabled={busy}
          aria-busy={busy}
          onClick={() => onConfirm(pending)}
          className="relative rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-ink"
        >
          {/* 글자를 지우면 알약 폭이 바뀐다. 숨기기만 하고 자리를 둔다 */}
          <span className={busy ? 'invisible' : undefined}>확인</span>
          {busy ? (
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner size={16} inButton />
            </span>
          ) : null}
        </button>
      </div>
    </div>
  )
}
