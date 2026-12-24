/**
 * 매주 시간을 정하는 파티의 순수 함수. 파티에는 요일과 시각이 없고, 정한 주마다 그 파티를 가리키는 한 번만 스케줄이 하나 있다.
 *
 * 고치기 · 지우기 · 매주 반복과 바꾸기의 기준은 보고 있는 주가 아니라 이번 주다. 지난 주의 스케줄은 바꾸지 않는다.
 *
 * @see docs/features/party-appointments.md `매주 시간을 정하는 파티`
 */
import { DIFFICULTY_NAME } from '../../constants/domain/boss-difficulty'
import { bossShortNameOf } from '../../lib/boss/bosses'
import { WEEKDAY_LABELS, resetWeekStartOf, shiftDateKey } from '../../lib/calendar'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import type { BossDifficulty } from '../../types'
import type { Party } from '../../types/party'
import type { PartyAppointment, PartyAppointmentOccurrence } from '../../types/party-appointment'
import {
  DEFAULT_LEAD_MINUTES,
  dateInWeek,
  initialDraft,
  memoOf,
  nextOccurrenceDateKey,
  toAppointment,
  weekdayOf,
  type AppointmentDraft,
} from './draft'
import { draftFromOccurrence } from './edit'
import { occurrencesInWeek } from './occurrences'

/** 함께 바뀌는 파티와 스케줄 */
export interface PartyBook {
  parties: Party[]
  appointments: PartyAppointment[]
}

/** `파티 시간 정하기` 의 한 줄. `occurrence` 는 그 주에 정한 시간이고 시간 미정이면 `null` */
export interface PartyRow {
  party: Party
  occurrence: PartyAppointmentOccurrence | null
}

/** 파티 화면과 배지의 주. 지난 주를 보고 있으면 이번 주다 */
export function partyWeekStartOf(viewedWeekStart: string, todayKey: string): string {
  const thisWeek = resetWeekStartOf(todayKey)
  return viewedWeekStart < thisWeek ? thisWeek : viewedWeekStart
}

/** 스케줄이 가리키는 파티. 가리키지 않거나 지운 파티면 `null` */
export function partyOfAppointment(appointment: PartyAppointment, parties: readonly Party[]): Party | null {
  return parties.find((party) => party.id === appointment.partyId) ?? null
}

/** 이어진 스케줄이 든 리셋 주. 그 파티의 스케줄이 아니면 `null` */
function linkedWeekOf(appointment: PartyAppointment, partyId: string): string | null {
  return appointment.partyId === partyId && appointment.schedule.type === 'once'
    ? resetWeekStartOf(appointment.schedule.dateKey)
    : null
}

function linkedOccurrences(
  appointments: readonly PartyAppointment[],
  partyId: string,
  weekStart: string,
): PartyAppointmentOccurrence[] {
  return occurrencesInWeek(
    appointments.filter((one) => linkedWeekOf(one, partyId) === weekStart),
    weekStart,
  )
}

/**
 * 그 주의 파티 목록. 시간 미정이 캐릭터 · 보스 이름 순으로 먼저, 정한 파티가 시간 순으로 뒤에 선다.
 *
 * @param nameOf 캐릭터 이름
 */
export function partyRowsInWeek(
  parties: readonly Party[],
  appointments: readonly PartyAppointment[],
  weekStart: string,
  nameOf: (ocid: string) => string,
): PartyRow[] {
  const rows = parties.map((party) => ({
    party,
    occurrence: linkedOccurrences(appointments, party.id, weekStart)[0] ?? null,
    character: nameOf(party.bosses[0]?.ocid ?? ''),
    boss: bossShortNameOf(party.bosses[0]?.bossKey, ''),
  }))
  rows.sort((a, b) => {
    if (a.occurrence !== null && b.occurrence !== null) {
      return a.occurrence.startsAt.getTime() - b.occurrence.startsAt.getTime()
    }
    if (a.occurrence !== null || b.occurrence !== null) return a.occurrence === null ? -1 : 1
    return a.character.localeCompare(b.character, 'ko') || a.boss.localeCompare(b.boss, 'ko')
  })
  return rows.map(({ party, occurrence }) => ({ party, occurrence }))
}

/** 파티 한 줄의 보스 이름. 첫 보스의 난이도 · 이름과 다른 보스 수의 `외 n마리`(같은 보스는 한 번만 셈) */
export function partyBossNames(party: Party): string {
  const [first] = party.bosses
  if (first === undefined) return ''
  const head = `${DIFFICULTY_NAME[first.difficulty as BossDifficulty] ?? first.difficulty} ${bossShortNameOf(first.bossKey, first.bossKey)}`
  const others = new Set(party.bosses.map((boss) => bossShortNameOf(boss.bossKey, boss.bossKey))).size - 1
  return others > 0 ? `${head} 외 ${others}마리` : head
}

/** 파티 한 줄의 캐릭터 이름. 첫 캐릭터와 다른 캐릭터 수의 `외 n캐릭터`(이름을 모르는 캐릭터는 빼고 셈) */
export function partyCharacterNames(party: Party, nameOf: (ocid: string) => string): string {
  const [first, ...others] = [...new Set(party.bosses.map((boss) => boss.ocid))].map(nameOf).filter((name) => name !== '')
  if (first === undefined) return ''
  return others.length > 0 ? `${first} 외 ${others.length}캐릭터` : first
}

/** 정한 시간의 짧은 표기(`일 18:00`) */
export function partyTimeLabel(occurrence: PartyAppointmentOccurrence): string {
  return `${WEEKDAY_LABELS[weekdayOf(occurrence.dateKey)]} ${occurrence.timeKst}`
}

/** 그 주에 시간을 정하지 않은 파티 수 */
export function undecidedPartyCount(
  parties: readonly Party[],
  appointments: readonly PartyAppointment[],
  weekStart: string,
): number {
  return parties.filter((party) => linkedOccurrences(appointments, party.id, weekStart).length === 0).length
}

/**
 * 시간 정하기와 파티 수정을 열 때의 값. 정한 시간이 없으면 요일과 시작을 고르지 않은 채다.
 *
 * @param occurrence 그 주에 정한 회차
 */
export function draftOfParty(party: Party, occurrence: PartyAppointmentOccurrence | null, now: Date): AppointmentDraft {
  return {
    ...(occurrence === null
      ? { ...initialDraft(now), undecided: { day: true, start: true } }
      : draftFromOccurrence(occurrence)),
    bosses: party.bosses,
    alarmOn: party.leadMinutes !== null,
    leadMinutes: party.leadMinutes ?? DEFAULT_LEAD_MINUTES,
    memo: party.memo ?? '',
  }
}

export function toParty(draft: AppointmentDraft, id: string): Party {
  const memo = memoOf(draft)
  return {
    id,
    bosses: draft.bosses,
    leadMinutes: draft.alarmOn ? draft.leadMinutes : null,
    ...(memo === undefined ? {} : { memo }),
  }
}

/** 파티의 보스 · 알림 · 메모를 옮겨 적은 스케줄 */
function withPartyContents(appointment: PartyAppointment, party: Party): PartyAppointment {
  const { memo: _, ...rest } = appointment
  return {
    ...rest,
    bosses: party.bosses,
    leadMinutes: party.leadMinutes,
    ...(party.memo === undefined ? {} : { memo: party.memo }),
  }
}

/**
 * 고른 날짜가 든 주의 시간을 정한 목록. 이미 정한 주면 그 스케줄을 고치고, 두 기기가 따로 정해 둘 남은 것은 하나로 줄인다.
 *
 * @param newId 새 스케줄을 만들 때 쓸 id
 */
export function applyPartyTime(
  appointments: readonly PartyAppointment[],
  party: Party,
  draft: AppointmentDraft,
  newId: string,
): PartyAppointment[] {
  const weekStart = resetWeekStartOf(draft.startDateKey)
  const current = linkedOccurrences(appointments, party.id, weekStart)[0]?.appointment
  const timed = toAppointment({ ...draft, repeats: false }, current?.id ?? newId)
  const decided: PartyAppointment = { ...withPartyContents(timed, party), partyId: party.id }
  const next = appointments.flatMap((one) => {
    if (one.id === current?.id) return [decided]
    return linkedWeekOf(one, party.id) === weekStart ? [] : [one]
  })
  return current === undefined ? [...next, decided] : next
}

/** 이번 주부터의 이어진 스케줄인가 */
function isLinkedFrom(appointment: PartyAppointment, partyId: string, thisWeek: string): boolean {
  const week = linkedWeekOf(appointment, partyId)
  return week !== null && week >= thisWeek
}

/** 보스 · 알림 · 메모를 고친 파티와, 같은 값을 적은 이번 주부터의 이어진 스케줄. 시간은 그대로다 */
export function applyPartyEdit(book: PartyBook, party: Party, draft: AppointmentDraft, thisWeek: string): PartyBook {
  const edited = toParty(draft, party.id)
  return {
    parties: book.parties.map((one) => (one.id === party.id ? edited : one)),
    appointments: book.appointments.map((one) =>
      isLinkedFrom(one, party.id, thisWeek) ? withPartyContents(one, edited) : one,
    ),
  }
}

/** 파티와 이번 주부터의 이어진 스케줄을 지운다 */
export function applyPartyDelete(book: PartyBook, party: Party, thisWeek: string): PartyBook {
  return {
    parties: book.parties.filter((one) => one.id !== party.id),
    appointments: book.appointments.filter((one) => !isLinkedFrom(one, party.id, thisWeek)),
  }
}

/**
 * 매주 반복을 매주 시간을 정하는 파티로 바꾼다. 이번 주 회차가 있으면 그 시간이 정한 시간으로 남고 다음 주부터 시간 미정이다.
 *
 * @param target 매주 반복 스케줄
 * @param options.weekStart 시트를 연 회차가 든 주. 이번 주가 아니면 이번 주만 고친 보스 · 알림을 그대로 둔다
 */
export function applyRepeatToParty(
  book: PartyBook,
  target: PartyAppointment,
  draft: AppointmentDraft,
  options: { weekStart: string; thisWeek: string; partyId: string; appointmentId: string },
): PartyBook {
  const { schedule } = target
  if (schedule.type !== 'weekly') return book
  const { thisWeek } = options
  const party = toParty(draft, options.partyId)
  const past: PartyAppointment[] =
    schedule.fromWeek < thisWeek
      ? [{ ...target, schedule: { ...schedule, untilWeek: thisWeek } }]
      : []
  const decided = occurrencesInWeek([target], thisWeek).map((occurrence): PartyAppointment => {
    const once: PartyAppointment = {
      id: options.appointmentId,
      bosses: party.bosses,
      timeKst: occurrence.timeKst,
      durationMinutes: (occurrence.endsAt.getTime() - occurrence.startsAt.getTime()) / 60_000,
      leadMinutes: party.leadMinutes,
      schedule: { type: 'once', dateKey: occurrence.dateKey },
      exceptions: {},
      ...(party.memo === undefined ? {} : { memo: party.memo }),
      partyId: party.id,
    }
    const keepsWeekValues = occurrence.overridden && options.weekStart !== thisWeek
    return keepsWeekValues ? { ...once, bosses: occurrence.bosses, leadMinutes: occurrence.leadMinutes } : once
  })
  return {
    parties: [...book.parties, party],
    appointments: book.appointments.flatMap((one) => (one.id === target.id ? [...past, ...decided] : [one])),
  }
}

/**
 * 매주 시간을 정하는 파티를 매주 반복으로 바꾼다. 이번 주를 정했으면 그 스케줄은 한 번만으로 남고 반복은 다음 주부터, 안 정했으면
 * 고른 요일의 다음 회차부터다. 다음 주부터 미리 정한 시간은 지운다.
 *
 * @param newId 새 반복 스케줄의 id
 */
export function applyPartyToRepeat(
  book: PartyBook,
  party: Party,
  draft: AppointmentDraft,
  now: Date,
  newId: string,
): PartyBook {
  const thisWeek = resetWeekStartOf(getCurrentKstDateKey(now))
  const weekday = weekdayOf(draft.startDateKey)
  const decided = linkedOccurrences(book.appointments, party.id, thisWeek).length > 0
  const startDateKey = decided
    ? dateInWeek(shiftDateKey(thisWeek, 7), weekday)
    : nextOccurrenceDateKey(weekday, draft.startMinutes, now)
  const edited = toParty(draft, party.id)
  return {
    parties: book.parties.filter((one) => one.id !== party.id),
    appointments: [
      ...book.appointments.flatMap((one) => {
        if (!isLinkedFrom(one, party.id, thisWeek)) return [one]
        return linkedWeekOf(one, party.id) === thisWeek ? [{ ...withPartyContents(one, edited), partyId: null }] : []
      }),
      toAppointment({ ...draft, startDateKey, repeats: true }, newId),
    ],
  }
}
