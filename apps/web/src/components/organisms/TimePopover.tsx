'use client'

import { hoursFrom, minuteValues, snapMinute } from '@maple-routine/core/lib/time-wheel-values'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { AnchoredPopover } from '../molecules/AnchoredPopover'

/** 마우스 휠을 이만큼 굴려야 한 칸 옮긴다. 트랙패드는 작은 값을 잇달아 보내 한 번 쓸어도 여러 칸이 넘어가기 때문이다 */
const WHEEL_STEP = 40

/** 휠 한 칸 오르내리기. 끝에서 반대쪽 끝으로 돈다 */
function stepIn(values: readonly number[], value: number, delta: number): number {
  const at = Math.max(values.indexOf(value), 0)
  return values[(at + delta + values.length) % values.length] ?? value
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * 휠 한 열. 위아래 이웃 값과 고른 값 셋을 보인다. 이웃을 누르거나 마우스 휠을 굴리거나 위아래 화살표 키로 한 칸씩 옮긴다. 막힌 값은 건너뛴다.
 */
function WheelColumn({
  label,
  values,
  value,
  format,
  isDisabled,
  onChange,
}: {
  readonly label: string
  readonly values: readonly number[]
  readonly value: number
  readonly format: (value: number) => string
  readonly isDisabled: (value: number) => boolean
  readonly onChange: (value: number) => void
}) {
  /** 막히지 않은 다음 값. 모두 막혔으면 그대로 */
  const move = (delta: number): number => {
    let next = value
    for (let tries = 0; tries < values.length; tries += 1) {
      next = stepIn(values, next, delta)
      if (!isDisabled(next)) return next
    }
    return value
  }
  const previous = stepIn(values, value, -1)
  const following = stepIn(values, value, 1)
  const column = useRef<HTMLDivElement>(null)
  const latest = useRef({ move, onChange })
  useLayoutEffect(() => {
    latest.current = { move, onChange }
  })

  // 굴리는 동안 뒤 창이 따라 구르면 팝오버가 닫힌다. React 의 휠 처리는 막을 수 없는 수동 리스너라 직접 붙인다.
  useEffect(() => {
    const element = column.current
    if (element === null) return
    let pending = 0
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      pending += event.deltaY
      if (Math.abs(pending) < WHEEL_STEP) return
      latest.current.onChange(latest.current.move(pending > 0 ? 1 : -1))
      pending = 0
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <div
      ref={column}
      role="spinbutton"
      aria-label={label}
      aria-valuenow={value}
      aria-valuetext={format(value)}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        onChange(move(event.key === 'ArrowDown' ? 1 : -1))
      }}
      className="relative flex w-16 shrink-0 flex-col items-center gap-[5px] rounded-[10px] whitespace-nowrap tabular-nums outline-none focus-visible:shadow-[0_0_0_2px_var(--color-accent)]"
    >
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => onChange(move(-1))} className="text-sm text-text-subtle">
        {format(previous)}
      </button>
      <span className="text-lg font-bold text-text">{format(value)}</span>
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => onChange(move(1))} className="text-sm text-text-subtle">
        {format(following)}
      </button>
    </div>
  )
}

/**
 * 시각 고르기 팝오버. 앱의 `TimePopover` 와 같은 시 · 분 휠이고 `확인` 을 눌러야 내보낸다. 바깥을 누르거나 Esc 를 누르면 버리고 닫는다.
 *
 * 종료 휠은 시작 시부터 세운다(`firstHour`). 23 다음 00 이 이어져 자정을 넘는 종료를 고를 수 있다. 알림의 `직접` 은 `시간 | 분 전`
 * 단위를 붙인 모양(`units`)이다.
 *
 * @example
 * {rect === null ? null : <TimePopover anchor={tileRef} anchorRect={rect} minutes={start} step={5} onConfirm={pick} onClose={close} />}
 */
export function TimePopover({
  anchor,
  anchorRect,
  minutes,
  step,
  firstHour = 0,
  isDisabled = () => false,
  units,
  onConfirm,
  onClose,
}: {
  readonly anchor: RefObject<HTMLElement | null>
  readonly anchorRect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  /** 처음 고른 값(0시부터의 분) */
  readonly minutes: number
  /** 분 휠의 단위 */
  readonly step: number
  /** 시 휠의 첫 시 */
  readonly firstHour?: number
  /** 고를 수 없는 값(0시부터의 분) */
  readonly isDisabled?: (minutes: number) => boolean
  /** 시와 분 뒤에 붙이는 단위. 없으면 `:` 로 잇는다 */
  readonly units?: { readonly hour: string; readonly minute: string }
  readonly onConfirm: (minutes: number) => void
  readonly onClose: () => void
}) {
  const [hour, setHour] = useState(() => Math.floor(minutes / 60))
  const [minute, setMinute] = useState(() => snapMinute(minutes % 60, step))
  const hours = hoursFrom(firstHour)
  const minuteList = minuteValues(step)
  const value = hour * 60 + minute
  const blocked = isDisabled(value)

  return (
    <AnchoredPopover
      anchor={anchor}
      anchorRect={anchorRect}
      label={units === undefined ? '시각 고르기' : '알림 시각 고르기'}
      onClose={onClose}
      className="flex flex-col items-end gap-2 rounded-[18px] px-[13px] py-[11px]"
    >
      <div className="relative flex items-center gap-[3px] px-1.5">
        <div
          aria-hidden="true"
          className={`absolute top-[17.5px] left-0 h-10 rounded-[10px] bg-field ${units === undefined ? 'w-40' : 'w-[220px]'}`}
        />
        <WheelColumn
          label={units === undefined ? '시' : units.hour}
          values={hours}
          value={hour}
          format={units === undefined ? twoDigits : String}
          // 시를 옮겨 그 시의 고른 분이 막히면 막히지 않은 분으로 옮겨 놓는다.
          isDisabled={(next) => minuteList.every((one) => isDisabled(next * 60 + one))}
          onChange={(next) => {
            setHour(next)
            if (isDisabled(next * 60 + minute)) setMinute(minuteList.find((one) => !isDisabled(next * 60 + one)) ?? minute)
          }}
        />
        <span className={units === undefined ? 'relative text-lg font-bold text-text' : 'relative text-sm text-text-muted'}>
          {units === undefined ? ':' : units.hour}
        </span>
        <WheelColumn
          label={units === undefined ? '분' : units.minute}
          values={minuteList}
          value={minute}
          format={units === undefined ? twoDigits : String}
          isDisabled={(next) => isDisabled(hour * 60 + next)}
          onChange={setMinute}
        />
        {units === undefined ? null : <span className="relative text-sm text-text-muted">{units.minute}</span>}
      </div>
      <button
        type="button"
        disabled={blocked}
        onClick={() => onConfirm(value)}
        className="rounded-full bg-accent-soft px-[11px] py-[5px] text-sm font-semibold text-accent-ink disabled:opacity-40"
      >
        확인
      </button>
    </AnchoredPopover>
  )
}
