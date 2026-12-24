import type { Party } from '../../../types/party'
import type { PartyAppointment } from '../../../types/party-appointment'
import { canSave, type AppointmentDraft } from '../draft'
import { occurrencesInWeek } from '../occurrences'
import {
  applyPartyDelete,
  applyPartyEdit,
  applyPartyTime,
  applyPartyToRepeat,
  applyRepeatToParty,
  draftOfParty,
  partyBossNames,
  partyCharacterNames,
  partyOfAppointment,
  partyRowsInWeek,
  partyWeekStartOf,
  toParty,
  undecidedPartyCount,
} from '../parties'

const LIMBO = { bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }
const LUCID = { bossKey: 'lucid', difficulty: 'hard', ocid: 'ocid-2' }

// 2026-10-01 은 목요일이고 그 리셋 주의 시작이다.
const LAST_WEEK = '2026-09-24'
const WEEK = '2026-10-01'
const NEXT_WEEK = '2026-10-08'
/** 2026-10-02(금) 13:20 KST */
const NOW = new Date('2026-10-02T04:20:00Z')

const PARTY: Party = { id: 'p1', bosses: [LIMBO], leadMinutes: 10, memo: '2번 방' }

function linked(id: string, dateKey: string, overrides: Partial<PartyAppointment> = {}): PartyAppointment {
  return {
    id,
    bosses: [LIMBO],
    timeKst: '21:00',
    durationMinutes: 30,
    leadMinutes: 10,
    schedule: { type: 'once', dateKey },
    exceptions: {},
    memo: '2번 방',
    partyId: 'p1',
    ...overrides,
  }
}

function weekly(overrides: Partial<PartyAppointment> = {}): PartyAppointment {
  return {
    id: 'w1',
    bosses: [LIMBO],
    timeKst: '21:00',
    durationMinutes: 30,
    leadMinutes: 10,
    schedule: { type: 'weekly', weekday: 6, fromWeek: '2026-09-17', untilWeek: null },
    exceptions: {},
    ...overrides,
  }
}

function draft(overrides: Partial<AppointmentDraft> = {}): AppointmentDraft {
  return {
    startDateKey: '2026-10-04',
    startMinutes: 18 * 60,
    endMinutes: 20 * 60,
    bosses: [LUCID],
    alarmOn: false,
    leadMinutes: 10,
    repeats: true,
    memo: '새 메모',
    ...overrides,
  }
}

/** 그 주에 서는 회차의 날짜 · 시각 */
const timesIn = (appointments: readonly PartyAppointment[], week: string) =>
  occurrencesInWeek(appointments, week).map((one) => `${one.dateKey} ${one.timeKst}`)

describe('목록', () => {
  const nameOf = (ocid: string): string => ({ 'ocid-1': '나', 'ocid-2': '가' })[ocid] ?? ''

  it('시간 미정이 캐릭터 · 보스 이름 순으로 먼저, 정한 파티가 시간 순으로 뒤다', () => {
    const parties: Party[] = [
      { id: 'late', bosses: [LIMBO], leadMinutes: null },
      { id: 'early', bosses: [LIMBO], leadMinutes: null },
      { id: 'na-limbo', bosses: [LIMBO], leadMinutes: null },
      { id: 'na-lucid', bosses: [{ ...LUCID, ocid: 'ocid-1' }], leadMinutes: null },
      { id: 'ga-lucid', bosses: [LUCID], leadMinutes: null },
    ]
    const appointments = [
      linked('a', '2026-10-05', { partyId: 'late' }),
      linked('b', '2026-10-03', { partyId: 'early' }),
      linked('c', '2026-10-09', { partyId: 'na-limbo' }),
    ]

    const rows = partyRowsInWeek(parties, appointments, WEEK, nameOf)

    expect(rows.map((row) => [row.party.id, row.occurrence?.dateKey ?? null])).toEqual([
      ['ga-lucid', null],
      ['na-lucid', null],
      ['na-limbo', null],
      ['early', '2026-10-03'],
      ['late', '2026-10-05'],
    ])
    expect(undecidedPartyCount(parties, appointments, WEEK)).toBe(3)
  })

  // 두 기기가 오프라인에서 같은 주를 각각 정하면 둘이 남는다.
  it('한 주에 둘이면 이른 쪽이 그 파티의 시간이다', () => {
    const rows = partyRowsInWeek([PARTY], [linked('b', '2026-10-05'), linked('a', '2026-10-03')], WEEK, nameOf)

    expect(rows.map((row) => row.occurrence?.appointment.id)).toEqual(['a'])
  })

  it('지난 주를 보고 있으면 이번 주, 아니면 보고 있는 주다', () => {
    expect(partyWeekStartOf(LAST_WEEK, '2026-10-02')).toBe(WEEK)
    expect(partyWeekStartOf(NEXT_WEEK, '2026-10-02')).toBe(NEXT_WEEK)
  })

  it('지운 파티를 가리키는 스케줄은 파티가 없는 것으로 읽는다', () => {
    expect(partyOfAppointment(linked('a', '2026-10-03'), [PARTY])).toBe(PARTY)
    expect(partyOfAppointment(linked('a', '2026-10-03'), [])).toBeNull()
    expect(partyOfAppointment(weekly(), [PARTY])).toBeNull()
  })
})

// 줄이 좁으면 모두 이은 이름은 뒤가 잘려 몇이 함께 가는지 보이지 않으므로, 첫 보스 · 첫 캐릭터만 적고 나머지는 수로 접는다.
describe('줄 글자', () => {
  const names = new Map([
    ['ocid-1', '아델'],
    ['ocid-2', '세나'],
  ])
  const nameOf = (ocid: string) => names.get(ocid) ?? ''

  it('보스 이름은 첫 보스의 난이도 · 이름이고, 다른 보스를 `외 n마리` 로 접되 같은 보스도 캐릭터마다 따로 센다', () => {
    expect(partyBossNames({ ...PARTY, bosses: [LIMBO] })).toBe('하드 림보')
    expect(partyBossNames({ ...PARTY, bosses: [LIMBO, LUCID, { ...LIMBO, ocid: 'ocid-2' }] })).toBe('하드 림보 외 2마리')
  })

  it('캐릭터 이름은 첫 캐릭터이고, 다른 캐릭터를 `외 n캐릭터` 로 접되 이름을 모르는 캐릭터는 세지 않는다', () => {
    expect(partyCharacterNames({ ...PARTY, bosses: [LIMBO, { ...LUCID, ocid: 'ocid-1' }] }, nameOf)).toBe('아델')
    expect(partyCharacterNames({ ...PARTY, bosses: [LIMBO, LUCID, { ...LUCID, ocid: 'ocid-3' }] }, nameOf)).toBe('아델 외 1캐릭터')
  })
})

describe('등록과 저장 조건', () => {
  it('매주 시간 정하기를 켠 초안은 보스만 있으면 저장되고 보스 · 알림 · 메모만 남는다', () => {
    const form = draft({ timeEachWeek: true, endMinutes: 18 * 60, alarmOn: true })

    expect(canSave(form)).toBe(true)
    expect(canSave({ ...form, bosses: [] })).toBe(false)
    expect(toParty(form, 'p9')).toEqual({ id: 'p9', bosses: [LUCID], leadMinutes: 10, memo: '새 메모' })
  })

  it('시간 미정인 파티는 요일과 시작을 모두 골라야 저장된다. 정한 파티는 정한 값으로 연다', () => {
    const empty = draftOfParty(PARTY, null, NOW)
    expect(empty).toMatchObject({ startMinutes: 14 * 60, undecided: { day: true, start: true }, bosses: [LIMBO], alarmOn: true, memo: '2번 방' })
    expect(canSave(empty)).toBe(false)
    expect(canSave({ ...empty, undecided: { day: true, start: false } })).toBe(false)
    expect(canSave({ ...empty, undecided: { day: false, start: false } })).toBe(true)

    const [occurrence] = occurrencesInWeek([linked('a', '2026-10-04')], WEEK)
    const decided = draftOfParty(PARTY, occurrence!, NOW)
    expect(decided).toMatchObject({ startDateKey: '2026-10-04', startMinutes: 21 * 60, endMinutes: 21 * 60 + 30 })
    expect(canSave(decided)).toBe(true)
  })
})

describe('시간 정하기', () => {
  it('파티의 보스 · 알림 · 메모로 한 번만 스케줄을 만들어 파티를 가리킨다', () => {
    expect(applyPartyTime([], PARTY, draft(), 'new')).toEqual([
      linked('new', '2026-10-04', { timeKst: '18:00', durationMinutes: 120 }),
    ])
  })

  it('이미 정한 주는 그 스케줄을 고치고, 같은 주에 남은 다른 것을 지운다. 다른 주와 다른 파티는 둔다', () => {
    const other = linked('x', '2026-10-03', { partyId: 'p2' })
    const next = applyPartyTime(
      [linked('b', '2026-10-05'), linked('a', '2026-10-03'), linked('c', '2026-10-09'), other],
      PARTY,
      draft(),
      'new',
    )

    expect(next.map((one) => one.id).sort()).toEqual(['a', 'c', 'x'])
    expect(timesIn(next.filter((one) => one.partyId === 'p1'), WEEK)).toEqual(['2026-10-04 18:00'])
  })
})

describe('파티 수정과 삭제', () => {
  const book = {
    parties: [PARTY],
    appointments: [linked('past', '2026-09-25'), linked('now', '2026-10-03'), linked('later', '2026-10-09'), weekly()],
  }

  it('보스 · 알림 · 메모를 파티와 이번 주부터의 이어진 스케줄에 적고 시간은 둔다. 지난 주는 그대로다', () => {
    const next = applyPartyEdit(book, PARTY, draft(), WEEK)

    expect(next.parties).toEqual([{ id: 'p1', bosses: [LUCID], leadMinutes: null, memo: '새 메모' }])
    const edited = { bosses: [LUCID], leadMinutes: null, memo: '새 메모' }
    expect(next.appointments).toEqual([
      book.appointments[0],
      linked('now', '2026-10-03', edited),
      linked('later', '2026-10-09', edited),
      book.appointments[3],
    ])
  })

  it('메모를 비우면 이어진 스케줄에서도 칸째 없어진다', () => {
    const next = applyPartyEdit(book, PARTY, draft({ memo: ' ' }), WEEK)

    expect('memo' in next.parties[0]!).toBe(false)
    expect('memo' in next.appointments[1]!).toBe(false)
  })

  it('지우면 파티와 이번 주부터의 이어진 스케줄이 사라지고 지난 주는 남는다', () => {
    const next = applyPartyDelete(book, PARTY, WEEK)

    expect(next.parties).toEqual([])
    expect(next.appointments.map((one) => one.id)).toEqual(['past', 'w1'])
  })
})

describe('매주 반복에서 매주 시간 정하기로', () => {
  const ids = { partyId: 'p9', appointmentId: 'once' }

  it('반복은 이번 주 앞에서 끝나고, 이번 주 시간은 정한 시간으로 남으며 다음 주부터 시간 미정이다', () => {
    const next = applyRepeatToParty({ parties: [], appointments: [weekly()] }, weekly(), draft(), { weekStart: NEXT_WEEK, thisWeek: WEEK, ...ids })

    expect(next.parties).toEqual([{ id: 'p9', bosses: [LUCID], leadMinutes: null, memo: '새 메모' }])
    expect(timesIn(next.appointments, LAST_WEEK)).toEqual(['2026-09-26 21:00'])
    expect(timesIn(next.appointments, WEEK)).toEqual(['2026-10-03 21:00'])
    expect(timesIn(next.appointments, NEXT_WEEK)).toEqual([])
    expect(next.appointments.find((one) => one.id === 'once')).toMatchObject({ partyId: 'p9', bosses: [LUCID], leadMinutes: null, memo: '새 메모' })
  })

  it('다른 주에서 켜면 이번 주만 고친 값은 그대로 남고 다음 주의 예외는 가져가지 않는다', () => {
    const exception = { dateKey: '2026-10-05', timeKst: '23:00', durationMinutes: 60, bosses: [LIMBO], leadMinutes: 30 }
    const target = weekly({ exceptions: { [WEEK]: exception, [NEXT_WEEK]: { ...exception, dateKey: '2026-10-12' } } })
    const next = applyRepeatToParty({ parties: [], appointments: [target] }, target, draft(), { weekStart: NEXT_WEEK, thisWeek: WEEK, ...ids })

    expect(occurrencesInWeek(next.appointments, WEEK)).toEqual([
      expect.objectContaining({ dateKey: '2026-10-05', timeKst: '23:00', bosses: [LIMBO], leadMinutes: 30 }),
    ])
    expect(timesIn(next.appointments, NEXT_WEEK)).toEqual([])
  })

  it('이번 주부터 시작한 반복은 통째로 바뀌고, 다음 주부터 시작하는 반복은 이번 주에 아무것도 남기지 않는다', () => {
    const fresh = weekly({ schedule: { type: 'weekly', weekday: 6, fromWeek: WEEK, untilWeek: null } })
    const future = weekly({ schedule: { type: 'weekly', weekday: 6, fromWeek: NEXT_WEEK, untilWeek: null } })
    const options = { weekStart: NEXT_WEEK, thisWeek: WEEK, ...ids }

    expect(applyRepeatToParty({ parties: [], appointments: [fresh] }, fresh, draft(), options).appointments.map((one) => one.id)).toEqual(['once'])
    expect(applyRepeatToParty({ parties: [], appointments: [future] }, future, draft(), options).appointments).toEqual([])
  })
})

describe('매주 시간 정하기에서 매주 반복으로', () => {
  it('이번 주를 정했으면 그 스케줄은 이음을 끊은 한 번만으로 남고 반복은 다음 주부터다. 먼저 정해 둔 시간은 지운다', () => {
    const appointments = [linked('past', '2026-09-25'), linked('now', '2026-10-03'), linked('later', '2026-10-09')]
    const next = applyPartyToRepeat({ parties: [PARTY], appointments }, PARTY, draft(), NOW, 'rep')

    expect(next.parties).toEqual([])
    expect(next.appointments.map((one) => one.id)).toEqual(['past', 'now', 'rep'])
    // 서버는 빠진 칸을 있던 값으로 읽어, 끊은 것은 null 로 적어야 한다.
    expect(next.appointments[1]).toMatchObject({ partyId: null, bosses: [LUCID], timeKst: '21:00' })
    expect(timesIn(next.appointments, WEEK)).toEqual(['2026-10-03 21:00'])
    expect(timesIn(next.appointments, NEXT_WEEK)).toEqual(['2026-10-11 18:00'])
  })

  it('이번 주를 안 정했으면 고른 요일의 다음 회차부터다. 지난 요일이면 다음 주부터다', () => {
    const start = (dateKey: string) =>
      applyPartyToRepeat({ parties: [PARTY], appointments: [] }, PARTY, draft({ startDateKey: dateKey }), NOW, 'rep').appointments

    // 일요일은 이번 주에 아직 남았고 목요일은 지났다.
    expect(timesIn(start('2026-10-04'), WEEK)).toEqual(['2026-10-04 18:00'])
    expect(timesIn(start('2026-10-01'), WEEK)).toEqual([])
    expect(timesIn(start('2026-10-01'), NEXT_WEEK)).toEqual(['2026-10-08 18:00'])
  })
})
