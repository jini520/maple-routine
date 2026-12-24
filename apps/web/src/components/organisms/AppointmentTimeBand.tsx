'use client'

import { MINUTE_STEP, formatClock, weekdayOf } from '@maple-routine/core/features/party-appointments/draft'
import { shiftDateKey, WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'
import { Calendar, Clock, Flag } from 'lucide-react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { AppointmentTile, valueColor, type ValueTone } from '../molecules/AppointmentTile'
import { WeekdayTile } from '../molecules/WeekdayTile'
import { CalendarPopover } from './CalendarPopover'
import { TimePopover } from './TimePopover'

/** 날짜 달력이 열어 두는 가장 먼 날. 스케줄은 길어야 몇 주 앞이다 */
const MAX_DAYS_AHEAD = 365

/** `11/28` 과 흐린 `(토)` */
function DayText({ dateKey, weekdayClass }: { readonly dateKey: string; readonly weekdayClass: string }) {
  const date = new Date(`${dateKey}T00:00:00Z`)
  return (
    <>
      {date.getUTCMonth() + 1}/{date.getUTCDate()}
      <span className={`text-xs font-normal ${weekdayClass}`}>({WEEKDAY_LABELS[date.getUTCDay()]})</span>
    </>
  )
}

/**
 * 파티 스케줄 창 맨 위의 날짜(반복이면 요일) · 시작 · 종료 타일. 앱의 `AppointmentTimeBand` 와 같은 규칙이다.
 *
 * 종료는 시각만 받고 시작보다 이르면 다음 날이다. 그때 날짜 타일은 `11/28 (토) ~ 11/29 (일)` 로 이틀을 적고 종료 값 옆에 `다음 날` 이
 * 붙는다. 반복 스케줄을 요일로 고를 때(`onChangeWeekday`)는 날짜 대신 요일 타일이 서고, 시작 · 종료는 그 오른쪽에 위아래로 선다.
 *
 * 좁은 폭은 날짜(요일)가 한 줄을 다 쓰고 시작 · 종료가 그 아래를 반씩 나눈다. 중간 폭의 날짜 · 시작 · 종료는 한 줄에 다 들지 않으면 시작 · 종료가
 * 함께 다음 줄로 내려간다.
 *
 * @example <AppointmentTimeBand todayKey={today} startDateKey={draft.startDateKey} startMinutes={…} endMinutes={…} endInvalid={false} onChangeStart={…} onChangeEnd={…} />
 */
export function AppointmentTimeBand({
  todayKey,
  startDateKey,
  startMinutes,
  endMinutes,
  endInvalid,
  readOnly = false,
  muted = false,
  onChangeStart,
  onChangeEnd,
  onChangeWeekday,
  weekStart,
  undecided,
  disabled = false,
}: {
  readonly todayKey: string
  readonly startDateKey: string
  readonly startMinutes: number
  /** 시작보다 이르면 다음 날 */
  readonly endMinutes: number
  /** 종료가 시작과 같다. 종료 값을 빨갛게 쓴다 */
  readonly endInvalid: boolean
  /** 상세의 읽기 모드 */
  readonly readOnly?: boolean
  /** 지난 주 스케줄. 값을 흐리게 쓴다 */
  readonly muted?: boolean
  readonly onChangeStart: (dateKey: string, minutes: number) => void
  readonly onChangeEnd: (minutes: number) => void
  /** 있으면 날짜 대신 요일을 고른다(반복 스케줄) */
  readonly onChangeWeekday?: (weekday: number) => void
  /** 한 주의 시간을 정할 때 그 리셋 주의 첫날. 요일 타일의 값이 그 주의 날짜이고 지난 요일을 막는다 */
  readonly weekStart?: string
  /** 아직 고르지 않은 요일 · 시작. 값이 회색 `미정` 이고, 시작을 고르기 전에는 종료를 누를 수 없다 */
  readonly undecided?: { readonly day: boolean; readonly start: boolean }
  /** 타일을 남긴 채 흐리게 막는다 */
  readonly disabled?: boolean
}) {
  const { ref: dateRef, rect: dateRect, toggle: toggleDate, close: closeDate } = usePopoverAnchor<HTMLButtonElement>()
  const { ref: startRef, rect: startRect, toggle: toggleStart, close: closeStart } = usePopoverAnchor<HTMLButtonElement>()
  const { ref: endRef, rect: endRect, toggle: toggleEnd, close: closeEnd } = usePopoverAnchor<HTMLButtonElement>()
  const startUndecided = undecided?.start === true
  const endsNextDay = !startUndecided && endMinutes < startMinutes
  const nextDateKey = shiftDateKey(startDateKey, 1)
  const startHour = Math.floor(startMinutes / 60)
  const startTone: ValueTone = { invalid: false, muted, readOnly }
  const endTone: ValueTone = { invalid: endInvalid && !startUndecided, muted, readOnly }
  // 읽기 모드의 요일은 값보다 흐리다. 바꿀 수 있는 값은 요일까지 같은 주황이다.
  const weekdayClass = readOnly && !muted ? 'text-text-muted' : valueColor(startTone)
  const byWeekday = onChangeWeekday !== undefined
  // 종료 휠은 시작 시부터 선다. 그 시의 시작 이하 분은 같은 시각이거나 하루 가까이 뒤라 막는다.
  const endTimeDisabled = (minutes: number): boolean => Math.floor(minutes / 60) === startHour && minutes <= startMinutes

  // 좁은 폭에 `min-w-0` 을 주면 폭 320 에서 `다음 날` 이 붙은 종료 값이 타일 밖으로 나간다.
  const timeTileClass = `phone:flex-1 ${byWeekday ? 'w-full' : 'w-40 shrink-0 mid:min-w-0 mid:flex-1'}`
  const startTile = (
    <AppointmentTile
      ref={startRef}
      label="시작"
      icon={Clock}
      name="시작 시각 고르기"
      tone={startTone}
      open={startRect !== null}
      onClick={toggleStart}
      className={timeTileClass}
    >
      {startUndecided ? <span className="text-text-muted">미정</span> : formatClock(startMinutes)}
    </AppointmentTile>
  )
  const endTile = (
    <AppointmentTile
      ref={endRef}
      label="종료"
      icon={Flag}
      name="종료 시각 고르기"
      tone={endTone}
      open={endRect !== null}
      onClick={toggleEnd}
      // 종료 휠은 시작 시부터 서므로 시작을 먼저 골라야 한다.
      disabled={startUndecided}
      className={timeTileClass}
    >
      {startUndecided ? <span className="text-text-muted">미정</span> : formatClock(endMinutes)}
      {endsNextDay ? <span className="text-xs font-normal text-text-muted">다음 날</span> : null}
    </AppointmentTile>
  )

  return (
    <div inert={disabled} className={`flex items-stretch gap-1.5 phone:flex-col ${byWeekday ? '' : 'mid:flex-wrap'} ${disabled ? 'opacity-40' : ''}`}>
      {byWeekday ? (
        <>
          <WeekdayTile
            weekday={weekdayOf(startDateKey)}
            endsNextDay={endsNextDay}
            onChange={onChangeWeekday}
            undecided={undecided?.day}
            weekStart={weekStart}
            todayKey={todayKey}
          />
          <div className="flex w-[200px] shrink-0 flex-col gap-1.5 phone:w-full phone:flex-row">
            {startTile}
            {endTile}
          </div>
        </>
      ) : (
        <>
          <AppointmentTile
            ref={dateRef}
            label="날짜"
            icon={Calendar}
            name="날짜 고르기"
            tone={startTone}
            open={dateRect !== null}
            onClick={toggleDate}
            className="min-w-0 flex-1 phone:flex-none mid:flex-[1000_1_228px]"
          >
            <DayText dateKey={startDateKey} weekdayClass={weekdayClass} />
            {endsNextDay ? (
              <>
                {' ~ '}
                <DayText dateKey={nextDateKey} weekdayClass={weekdayClass} />
              </>
            ) : null}
          </AppointmentTile>
          <div className="flex gap-1.5 mid:flex-[1_0_326px]">
            {startTile}
            {endTile}
          </div>
        </>
      )}

      {dateRect === null ? null : (
        <CalendarPopover
          anchor={dateRef}
          anchorRect={dateRect}
          align="start"
          selected={startDateKey}
          min={todayKey}
          max={shiftDateKey(todayKey, MAX_DAYS_AHEAD)}
          onConfirm={(dateKey) => {
            onChangeStart(dateKey, startMinutes)
            closeDate()
          }}
          onClose={closeDate}
        />
      )}
      {startRect === null ? null : (
        <TimePopover
          anchor={startRef}
          anchorRect={startRect}
          minutes={startMinutes}
          step={MINUTE_STEP}
          onConfirm={(minutes) => {
            onChangeStart(startDateKey, minutes)
            closeStart()
          }}
          onClose={closeStart}
        />
      )}
      {endRect === null ? null : (
        <TimePopover
          anchor={endRef}
          anchorRect={endRect}
          minutes={endMinutes}
          step={MINUTE_STEP}
          firstHour={startHour}
          isDisabled={endTimeDisabled}
          onConfirm={(minutes) => {
            onChangeEnd(minutes)
            closeEnd()
          }}
          onClose={closeEnd}
        />
      )}
    </div>
  )
}
