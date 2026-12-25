/** 데모 화면의 파티 스케줄. 이미 적어 둔 스케줄 둘과, 튜토리얼에서 만드는 파티 하나다 */
import { resetWeekStartOf } from '../../../lib/calendar'
import { activeDifficultiesNow } from '../../../lib/boss/bosses'
import { getCurrentKstDateKey } from '../../../lib/scheduler/reset-clock'
import type { Party } from '../../../types/party'
import type { PartyAppointment, PartyAppointmentBoss, PartyAppointmentOccurrence } from '../../../types/party-appointment'
import { bossPickerSections, type PickerTile } from '../../party-appointments/boss-picker'
import { dateInWeek, initialDraft, type AppointmentDraft } from '../../party-appointments/draft'
import { occurrencesInWeek } from '../../party-appointments/occurrences'
import type { BossPickerSource } from '../../party-appointments/picker-source'
import { demoBossCharacters, demoPartySizesOf } from './bosses'
import { ADELE, CHEONGMYO, DEMO_CHARACTERS, KANG_EUNHO } from './characters'
import type { PartySheetScene } from './scenes'

const SATURDAY = 6

/** 파티에 넣는 보스 */
export const DEMO_PARTY_BOSS: PartyAppointmentBoss = { bossKey: 'kaling', difficulty: 'extreme', ocid: CHEONGMYO.ocid }

export const DEMO_PARTY: Party = { id: '7a1d2c3e-5f60-4b71-8c82-9d93ae04bf21', bosses: [DEMO_PARTY_BOSS], leadMinutes: 10 }

export interface DemoParties {
  readonly weekStart: string
  /** 이미 적어 둔 매주 반복 스케줄 */
  readonly appointments: readonly PartyAppointment[]
  /** 튜토리얼에서 만든 파티에 정한 이번 주의 시간 */
  readonly decided: PartyAppointment
  readonly occurrence: PartyAppointmentOccurrence
}

function weekly(id: string, weekday: number, timeKst: string, fromWeek: string, bosses: readonly PartyAppointmentBoss[], now: Date): PartyAppointment[] {
  const open = bosses.filter((boss) => activeDifficultiesNow(boss.bossKey, now).some((difficulty) => difficulty === boss.difficulty))
  if (open.length === 0) return []
  return [{ id, bosses: open, timeKst, durationMinutes: 60, leadMinutes: 10, schedule: { type: 'weekly', weekday, fromWeek, untilWeek: null }, exceptions: {} }]
}

export function demoParties(now: Date): DemoParties {
  const weekStart = resetWeekStartOf(getCurrentKstDateKey(now))
  const decided: PartyAppointment = {
    id: '2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a41',
    bosses: DEMO_PARTY.bosses,
    timeKst: '21:00',
    durationMinutes: 60,
    leadMinutes: DEMO_PARTY.leadMinutes,
    schedule: { type: 'once', dateKey: dateInWeek(weekStart, SATURDAY) },
    exceptions: {},
    partyId: DEMO_PARTY.id,
  }
  return {
    weekStart,
    appointments: [
      ...weekly('0c1b7f52-3d84-4a6e-9f13-5e2a7c40d861', 4, '21:00', weekStart, [
        { bossKey: 'chosen_seren', difficulty: 'extreme', ocid: KANG_EUNHO.ocid },
        { bossKey: 'guardian_kalos', difficulty: 'extreme', ocid: KANG_EUNHO.ocid },
      ], now),
      ...weekly('b84e0d17-6a2f-4c95-8e31-1f7d9b25ca03', 0, '20:00', weekStart, [
        { bossKey: 'limbo', difficulty: 'extreme', ocid: ADELE.ocid },
      ], now),
    ],
    decided,
    occurrence: occurrencesInWeek([decided], weekStart)[0]!,
  }
}

/** 데모 화면의 파티 시트가 여는 값 */
export interface AppointmentSheetSeed {
  readonly now: Date
  readonly source: BossPickerSource
  /** 추가 시트에 적힌 값. 보스 추가 단계의 고른 보스도 여기서 온다 */
  readonly draft?: AppointmentDraft
  readonly step?: PartySheetScene['step']
}

/** @param scene 등록 시트의 장면. 시간 정하기로 열면 비운다 */
export function demoSheetSeed(scene: PartySheetScene | null, now: Date): AppointmentSheetSeed {
  const registered = new Map(
    demoBossCharacters(now).map(({ ocid, weeklyBosses }) => [
      ocid,
      weeklyBosses.flatMap(({ bossKey, difficulty }): PickerTile[] => (bossKey === null ? [] : [{ bossKey, difficulty }])),
    ]),
  )
  const source: BossPickerSource = {
    characters: DEMO_CHARACTERS.map(({ ocid, name, level, imageUrl, worldKey }) => ({
      ocid,
      name,
      level,
      imageUrl,
      worldKey,
      registeredCount: registered.get(ocid)!.length,
    })),
    initialOcid: CHEONGMYO.ocid,
    sectionsOf: (ocid) =>
      bossPickerSections({ ocid, registered: registered.get(ocid) ?? [], partySizes: demoPartySizesOf(ocid, now), partyShares: {}, now }),
  }
  if (scene === null) return { now, source }
  return {
    now,
    source,
    step: scene.step,
    draft: { ...initialDraft(now, true), timeEachWeek: scene.eachWeek, bosses: scene.picked ? [DEMO_PARTY_BOSS] : [] },
  }
}
