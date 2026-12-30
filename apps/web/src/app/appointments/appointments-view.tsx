import { agendaDays, thisWeekJumpOf } from '@maple-routine/core/features/party-appointments/agenda'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import type { PartyAppointmentCreateKind } from '@maple-routine/core/features/party-appointments/open-request'
import { occurrenceKeyOf, weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { accentOccurrences } from '@maple-routine/core/features/party-appointments/upcoming'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { PartyAppointment, PartyAppointmentOccurrence } from '@maple-routine/core/types/party-appointment'
import { useMemo, type ComponentProps, type ReactNode } from 'react'

import type { AppointmentCharacter } from '../../components/organisms/AppointmentBossList'
import { PartyScheduleBody } from '../../components/templates/PartyScheduleBody'

type BodyProps = ComponentProps<typeof PartyScheduleBody>

export interface AppointmentsViewProps {
  readonly faq: BodyProps['faq']
  /** 화면에 보일 약속 전부 */
  readonly appointments: readonly PartyAppointment[]
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  /** 저장해 둔 보기. 아직 못 읽었으면 `null` */
  readonly view: BodyProps['view']
  readonly nowMs: number
  /** 보는 주의 시작 */
  readonly weekStart: string
  readonly partyTime: ReactNode
  /** ＋ 메뉴를 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly menuOpened?: boolean
  readonly onSelectView: BodyProps['onSelectView']
  readonly onSelectWeek: (weekStart: string) => void
  readonly onPressOccurrence: (occurrence: PartyAppointmentOccurrence) => void
  readonly onCreate: (kind: PartyAppointmentCreateKind) => void
}

/**
 * 파티 스케줄 페이지의 그리는 부분. 약속에서 보는 주의 회차 · 시간표 · 목록을 만들어 본문에 넘긴다. 약속은 배선(`AppointmentsHost`)이 읽고,
 * 튜토리얼의 데모 화면은 지어낸 약속을 준다.
 *
 * @example <AppointmentsView faq={faq} appointments={appointments} characters={characters} view={view} nowMs={nowMs} weekStart={weekStart} … />
 */
export function AppointmentsView({ appointments, nowMs, weekStart, onSelectWeek, ...body }: AppointmentsViewProps) {
  const todayKey = getCurrentKstDateKey(new Date(nowMs))
  const thisWeek = resetWeekStartOf(todayKey)
  const occurrences = useMemo(() => occurrencesInWeek(appointments, weekStart), [appointments, weekStart])
  const agenda = useMemo(() => agendaDays(occurrences), [occurrences])
  const accentKeys = useMemo(() => new Set(accentOccurrences(appointments, new Date(nowMs)).map(occurrenceKeyOf)), [appointments, nowMs])
  const timeline = useMemo(() => weekTimeline(occurrences, weekStart, nowMs, accentKeys), [occurrences, weekStart, nowMs, accentKeys])

  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, new Date(nowMs))
  const jump = thisWeekJumpOf(weekStart, thisWeek)
  return (
    <PartyScheduleBody
      {...body}
      stepper={{
        primary: periodLabel.primary,
        secondary: periodLabel.secondary,
        // 미래 주로도 갈 수 있어서 이번 주로 돌아오는 겹화살표가 양쪽에 있다.
        jumpBack: { label: '이번 주로 이동', disabled: jump !== 'back', onClick: () => onSelectWeek(thisWeek) },
        prev: { label: '이전 주', onClick: () => onSelectWeek(shiftDateKey(weekStart, -7)) },
        next: { label: '다음 주', onClick: () => onSelectWeek(shiftDateKey(weekStart, 7)) },
        jumpForward: { label: '이번 주로 이동', disabled: jump !== 'forward', onClick: () => onSelectWeek(thisWeek) },
      }}
      timeline={timeline}
      agenda={agenda}
      todayKey={todayKey}
      nowMs={nowMs}
    />
  )
}
