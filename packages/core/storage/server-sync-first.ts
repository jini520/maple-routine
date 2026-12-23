/**
 * 처음 동기화가 기기의 기록을 모두 대기 표에 넣는 자리와 그 표시(Preferences `firstServerSync`).
 *
 * 기기 변환이 옮긴 줄은 트리거를 거치지 않아 대기 표에 없다. 대기 표는 앱이 꺼져도 남아서, 어디까지 올렸는지는 적지 않고 넣기를
 * 마친 시각과 받기를 끝냈는지, 처음 동기화를 마쳤는지만 적는다.
 *
 * @see docs/foundation/server-sync.md `처음 동기화`
 */
import { bossProfitCalculatorSyncRecordIds } from './boss-profit-calculator-records'
import { subPageOrderSyncRecordIds } from './bar-order'
import { trackedCharacterSyncRecordIds } from './character-selection'
import { figureMotionSyncRecordIds } from './figure-motions'
import { STORAGE_KEYS } from './keys'
import { manualTrackedSyncRecordIds } from './manual-tracked-content'
import { mapleIdNameSyncRecordIds } from './maple-id-names'
import { partySyncRecordIds } from './parties'
import { partyAppointmentSyncRecordIds } from './party-appointments'
import { preferences } from './ports'
import { enqueueServerSyncRecords, preferenceRecordIdOf, type ServerSyncTable } from './server-sync-queue'
import { storedSettingColumns } from './server-sync-records'
import { sharedProgressSyncRecordIds } from './shared-progress-cache'
import { getBossProfitDb } from './sqlite/db'
import { enqueueAllRecordRows } from './sqlite/server-sync-triggers'
import { inTransaction } from './sqlite/transaction'

export interface FirstServerSync {
  /** 넣기를 마친 시각(ISO). 이 시각까지 대기 표에 들어간 줄이 처음 올리기다 */
  queuedAt: string
  /** 넣은 뒤 `hasMore` 가 꺼질 때까지 받았나. 받기 전에 올리면 유일 기준이 같은 기기 줄이 서버 id 로 바뀌지 않은 채 올라간다 */
  pulled: boolean
  /** 받기 · 처음 올리기 · 다시 받기를 마쳤나. 마치기 전에는 앱을 잠근다 */
  done: boolean
}

/**
 * 깨진 표시는 마친 것으로 읽는다. 다시 넣으면 받은 기록까지 서버로 되돌아가고, 마친 것으로 읽으면 처음 올리기의 거절이 알려질 뿐이다.
 * 마치지 않은 것으로 읽으면 실행마다 앱을 잠근다.
 */
const BROKEN: FirstServerSync = { queuedAt: '', pulled: true, done: true }

/** 처음 동기화의 표시. 아직 넣지 않았으면 `null` 이다. */
export async function getFirstServerSync(): Promise<FirstServerSync | null> {
  const raw = await preferences.get(STORAGE_KEYS.firstServerSync)
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw) as { queuedAt?: unknown; pulled?: unknown; done?: unknown }
    if (typeof parsed.queuedAt !== 'string' || typeof parsed.pulled !== 'boolean') return BROKEN
    return { queuedAt: parsed.queuedAt, pulled: parsed.pulled, done: parsed.done === true }
  } catch {
    return BROKEN
  }
}

async function setFirstServerSync(first: FirstServerSync): Promise<void> {
  await preferences.set(STORAGE_KEYS.firstServerSync, JSON.stringify(first))
}

/** Preferences 기록의 대기 줄. 저장 함수가 넣는 항목과 같다. */
async function preferenceRecords(): Promise<{ table: ServerSyncTable; recordId: string }[]> {
  const listers: [ServerSyncTable, () => Promise<string[]>][] = [
    ['parties', partySyncRecordIds],
    ['partyAppointments', partyAppointmentSyncRecordIds],
    ['bossProfitCalculatorRecords', bossProfitCalculatorSyncRecordIds],
    ['manualTrackedItems', manualTrackedSyncRecordIds],
    ['sharedContentProgress', sharedProgressSyncRecordIds],
    ['mapleIdNames', mapleIdNameSyncRecordIds],
    ['trackedCharacters', trackedCharacterSyncRecordIds],
    ['representativeCharacterMotions', figureMotionSyncRecordIds],
    ['accountSettings', async () => (await storedSettingColumns()).map((column) => preferenceRecordIdOf('accountSettings', [column]))],
    ['bottomBarSubPageOrders', subPageOrderSyncRecordIds],
  ]
  const records: { table: ServerSyncTable; recordId: string }[] = []
  for (const [table, list] of listers) for (const recordId of await list()) records.push({ table, recordId })
  return records
}

/**
 * 기기의 기록을 모두 대기 표에 넣고 표시를 적는다. 이미 대기 줄이 있는 기록은 그 줄을 둔다. 넣는 동안 앱이 꺼지면 표시가 없어 다음
 * 동기화가 다시 넣고, 같은 결과가 된다.
 *
 * @returns 적은 표시. 받기는 아직 끝내지 않았다
 */
export async function enqueueAllServerSyncRecords(): Promise<FirstServerSync> {
  // Preferences 를 트랜잭션 밖에서 읽는다. 트랜잭션을 길게 쥐면 같은 연결의 다른 쓰기가 그 안에 섞인다.
  const records = await preferenceRecords()
  const queuedAt = new Date().toISOString()
  const db = await getBossProfitDb()
  await inTransaction(db, async () => {
    await enqueueAllRecordRows(db, queuedAt)
    await enqueueServerSyncRecords(db, records, queuedAt)
  })
  const first: FirstServerSync = { queuedAt, pulled: false, done: false }
  await setFirstServerSync(first)
  return first
}

/**
 * 처음 올리기 줄이 대기 표에 남았나. 넣기를 마친 시각까지 들어간 줄이다. 처음 동기화가 넣지 않았으면 없다. 새로 깐 앱의 안내가 이
 * 기기가 올릴 기록을 가졌는지 본다. 넣은 뒤에 들어간 줄은 세지 않는다. 세면 캐릭터 설정을 마친 새 기기도 기록을 가진 기기가 된다.
 */
export async function hasFirstUploadRows(): Promise<boolean> {
  const first = await getFirstServerSync()
  if (first === null) return false
  const db = await getBossProfitDb()
  const { values } = await db.query(`SELECT 1 FROM server_sync_queue WHERE created_at <= ? LIMIT 1`, [first.queuedAt])
  return (values ?? []).length > 0
}

/** 처음 동기화의 받기를 끝냈다. 그 뒤의 동기화는 평소처럼 올린 뒤 받는다. */
export async function markFirstServerSyncPulled(first: FirstServerSync): Promise<void> {
  await setFirstServerSync({ ...first, pulled: true })
}

/** 처음 동기화를 마쳤다. 그 뒤로는 앱을 잠그지 않는다. */
export async function markFirstServerSyncDone(first: FirstServerSync): Promise<void> {
  await setFirstServerSync({ ...first, pulled: true, done: true })
}
