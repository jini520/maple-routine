/**
 * 스케줄 시트 · 창의 저장 버튼이 하는 일. 열린 폼과 적은 값에서 다음 파티와 스케줄을 낸다. 앱과 웹이 함께 쓴다.
 *
 * 화면의 파티와 스케줄은 숨은 보스를 뺀 것이라, 저장된 그대로의 것을 찾아 숨은 보스를 되붙인다. 그대로 저장하면 숨은 보스가 서버와
 * 키가 멀쩡한 다른 기기에서까지 지워진다.
 */
import { resetWeekStartOf } from '../../lib/calendar'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import type { Party } from '../../types/party'
import type { PartyAppointment } from '../../types/party-appointment'
import { toAppointment, type AppointmentDraft } from './draft'
import { applyEdit } from './edit'
import { withHiddenBosses, withHiddenPartyBosses, type HiddenOcid } from './hidden-bosses'
import { applyPartyEdit, applyPartyTime, applyPartyToRepeat, applyRepeatToParty, toParty, type PartyBook } from './parties'

/** 저장할 때 열려 있던 폼. 파티와 스케줄은 화면이 보던 것이다 */
export type ScheduleForm =
  | { kind: 'create' }
  | { kind: 'edit'; appointment: PartyAppointment; weekStart: string; thisWeekOnly: boolean }
  /** 파티 수정 */
  | { kind: 'party'; party: Party }
  /** 시간 정하기 */
  | { kind: 'time'; party: Party }

/** 화면이 보던 것에 해당하는 저장된 그대로의 것 */
export function storedOf<T extends { id: string }>(stored: readonly T[], shown: T): T {
  return stored.find((one) => one.id === shown.id) ?? shown
}

/**
 * 폼을 저장한 파티와 스케줄.
 *
 * @param book 저장된 그대로의 파티와 스케줄
 */
export function applyScheduleForm(
  book: PartyBook,
  form: ScheduleForm,
  draft: AppointmentDraft,
  options: { hidden: HiddenOcid; now: Date; newId: () => string },
): PartyBook {
  const { hidden, now, newId } = options
  const thisWeek = resetWeekStartOf(getCurrentKstDateKey(now))
  switch (form.kind) {
    case 'create':
      return draft.timeEachWeek === true
        ? { ...book, parties: [...book.parties, toParty(draft, newId())] }
        : { ...book, appointments: [...book.appointments, toAppointment(draft, newId())] }
    case 'edit': {
      const { weekStart, thisWeekOnly } = form
      const original = storedOf(book.appointments, form.appointment)
      const kept = withHiddenBosses(draft, original, weekStart, hidden)
      if (draft.timeEachWeek === true) {
        return applyRepeatToParty(book, original, kept, { weekStart, thisWeek, partyId: newId(), appointmentId: newId() })
      }
      return { ...book, appointments: applyEdit(book.appointments, original, weekStart, kept, { thisWeekOnly, newId: newId() }) }
    }
    case 'party': {
      const party = storedOf(book.parties, form.party)
      const kept = withHiddenPartyBosses(draft, party, hidden)
      return draft.timeEachWeek === true
        ? applyPartyEdit(book, party, kept, thisWeek)
        : applyPartyToRepeat(book, party, kept, now, newId())
    }
    case 'time': {
      const party = storedOf(book.parties, form.party)
      // 알림 없이 저장은 그 주만 알림을 끈다. 파티의 알림은 그대로라 다음 주에는 다시 단다.
      const timed = draft.alarmOn ? party : { ...party, leadMinutes: null }
      return { ...book, appointments: applyPartyTime(book.appointments, timed, draft, newId()) }
    }
  }
}
