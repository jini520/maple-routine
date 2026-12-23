import type { Party } from '../../../types/party'
import type { PartyAppointment } from '../../../types/party-appointment'
import { initialDraft } from '../draft'
import { draftOfParty, type PartyBook } from '../parties'
import { applyScheduleForm, type ScheduleForm } from '../save-form'

const LIMBO = { bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }
/** 이 기기에서 숨은 캐릭터의 보스 */
const HIDDEN = { bossKey: 'lucid', difficulty: 'hard', ocid: '#a1b2' }
const WEEK = '2026-10-01'
/** 2026-10-02(금) 13:20 KST */
const NOW = new Date('2026-10-02T04:20:00Z')
const PARTY: Party = { id: 'p1', bosses: [LIMBO, HIDDEN], leadMinutes: 10 }
const VISIBLE: Party = { ...PARTY, bosses: [LIMBO] }

const WEEKLY: PartyAppointment = {
  id: 'w1',
  bosses: [LIMBO, HIDDEN],
  timeKst: '21:00',
  durationMinutes: 30,
  leadMinutes: 10,
  schedule: { type: 'weekly', weekday: 6, fromWeek: '2026-09-17', untilWeek: null },
  exceptions: {},
}

function save(book: PartyBook, form: ScheduleForm, draft = draftOfParty(VISIBLE, null, NOW)): PartyBook {
  let next = 0
  return applyScheduleForm(book, form, draft, { hidden: (ocid) => ocid.startsWith('#'), now: NOW, newId: () => `new-${++next}` })
}

describe('applyScheduleForm', () => {
  it('매주 시간 정하기를 켠 추가는 파티만 만들고, 끈 추가는 스케줄만 만든다', () => {
    const draft = { ...initialDraft(NOW, true), bosses: [LIMBO] }
    const book = { parties: [], appointments: [] }

    const party = save(book, { kind: 'create' }, { ...draft, timeEachWeek: true })
    expect(party.parties).toHaveLength(1)
    expect(party.appointments).toEqual([])

    const repeat = save(book, { kind: 'create' }, draft)
    expect(repeat.parties).toBe(book.parties)
    expect(repeat.appointments).toHaveLength(1)
  })

  it('파티를 고치거나 시간을 정해도 숨은 보스를 남긴다', () => {
    const book = { parties: [PARTY], appointments: [] }
    const draft = { ...draftOfParty(VISIBLE, null, NOW), startDateKey: '2026-10-04', undecided: undefined }

    const edited = save(book, { kind: 'party', party: VISIBLE }, { ...draft, timeEachWeek: true, memo: '2번 방' })
    expect(edited.parties[0]).toMatchObject({ bosses: [LIMBO, HIDDEN], memo: '2번 방' })

    const timed = save(book, { kind: 'time', party: VISIBLE }, draft)
    expect(timed.appointments[0]).toMatchObject({ partyId: 'p1', bosses: [LIMBO, HIDDEN], leadMinutes: 10 })
  })

  // 알림 없이 저장은 정하는 그 주의 이야기다. 파티의 알림까지 끄면 권한을 켠 뒤에도 다음 주 알림이 없다.
  it('알림을 끈 채 시간을 정하면 그 주의 스케줄만 알림이 없다', () => {
    const book = { parties: [PARTY], appointments: [] }
    const draft = { ...draftOfParty(VISIBLE, null, NOW), startDateKey: '2026-10-04', undecided: undefined, alarmOn: false }

    const next = save(book, { kind: 'time', party: VISIBLE }, draft)

    expect(next.appointments[0]!.leadMinutes).toBeNull()
    expect(next.parties[0]!.leadMinutes).toBe(10)
  })

  it('매주 반복에서 매주 시간 정하기를 켜면 파티가 되고, 파티에서 끄면 매주 반복이 된다', () => {
    const draft = { ...initialDraft(NOW, true), bosses: [LIMBO] }

    const party = save(
      { parties: [], appointments: [WEEKLY] },
      { kind: 'edit', appointment: WEEKLY, weekStart: WEEK, thisWeekOnly: false },
      { ...draft, timeEachWeek: true },
    )
    expect(party.parties[0]!.bosses).toEqual([LIMBO, HIDDEN])
    expect(party.appointments.some((one) => one.partyId === party.parties[0]!.id)).toBe(true)

    const repeat = save({ parties: [PARTY], appointments: [] }, { kind: 'party', party: VISIBLE }, draft)
    expect(repeat.parties).toEqual([])
    expect(repeat.appointments[0]!.schedule.type).toBe('weekly')
  })
})
