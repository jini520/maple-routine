/**
 * 매주 시간을 정하는 파티 목록. Preferences 의 JSON 한 칸이고 칸 이름은 서버 `parties` 와 같다.
 *
 * 깨진 JSON 은 빈 목록으로 읽고, 모양이 틀렸거나 아는 보스가 없는 파티는 그 파티만 버린다.
 */
import type { Party } from '../types/party'
import { STORAGE_KEYS } from './keys'
import {
  isAlarm,
  isRecord,
  isStoredBossList,
  recordsById,
  storedBossesOf,
  toBosses,
  type StoredPartyAppointmentBoss,
} from './party-appointments'
import { preferences } from './ports'
import { whenRecordsReleased } from './record-hold'
import { prefsOf, type SaveSession } from './save-session'
import { enqueueChangedPreferenceRecords } from './server-sync-queue'

/** 저장된 파티 하나. */
export interface StoredParty {
  id: string
  bosses: StoredPartyAppointmentBoss[]
  alarmMinutesBefore: number | null
  memo?: string
}

function isStoredParty(value: unknown): value is StoredParty {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isStoredBossList(value.bosses) &&
    isAlarm(value.alarmMinutesBefore) &&
    (value.memo === undefined || typeof value.memo === 'string')
  )
}

function toParty(stored: StoredParty): Party | null {
  const bosses = toBosses(stored.bosses)
  if (bosses.length === 0) return null
  return {
    id: stored.id,
    bosses,
    leadMinutes: stored.alarmMinutesBefore,
    ...(stored.memo === undefined ? {} : { memo: stored.memo }),
  }
}

function storedPartyOf(party: Party): StoredParty {
  return {
    id: party.id,
    bosses: storedBossesOf(party.bosses),
    alarmMinutesBefore: party.leadMinutes,
    ...(party.memo === undefined ? {} : { memo: party.memo }),
  }
}

/** 저장된 그대로의 목록. 없거나 깨졌으면 빈 목록이다. */
async function readStored(session?: SaveSession): Promise<unknown[]> {
  const raw = await prefsOf(session).get(STORAGE_KEYS.parties)
  if (raw === null) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 그 저장이 모아 둔 값을 먼저 읽음
 */
export async function getParties(session?: SaveSession): Promise<Party[]> {
  await whenRecordsReleased()
  return (await readStored(session)).flatMap((stored) => (isStoredParty(stored) ? (toParty(stored) ?? []) : []))
}

/**
 * 더하거나 고치거나 지운 파티를 대기 표에 넣는다.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setParties(parties: readonly Party[], session?: SaveSession): Promise<void> {
  await whenRecordsReleased()
  const before = await readStored(session)
  const stored = parties.map(storedPartyOf)
  await prefsOf(session).set(STORAGE_KEYS.parties, JSON.stringify(stored))
  await enqueueChangedPreferenceRecords('parties', recordsById(before), recordsById(stored), session)
}

/** 처음 동기화가 넣는 대기 줄 id. 저장 함수가 넣는 것과 같다. */
export async function partySyncRecordIds(): Promise<string[]> {
  return [...recordsById(await readStored()).keys()]
}

/** 월드 리프한 캐릭터가 가는 보스 판을 새 ocid 로 바꾸는 함수. 바꾼 것이 있으면 참이다. */
export async function movePartiesToOcid(fromOcid: string, toOcid: string, session?: SaveSession): Promise<boolean> {
  const parties = await getParties(session)
  if (!parties.some((party) => party.bosses.some((boss) => boss.ocid === fromOcid))) return false
  await setParties(
    parties.map((party) => ({
      ...party,
      bosses: party.bosses.map((boss) => (boss.ocid === fromOcid ? { ...boss, ocid: toOcid } : boss)),
    })),
    session,
  )
  return true
}
