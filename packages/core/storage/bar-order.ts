/**
 * 하단바 순서(JSON 한 칸). 사용자가 고른 것이라 데이터 삭제가 지우지 않는다.
 *
 * 저장은 서버 칸과 같은 이름(`{ groupKeys, subPageKeys }`)이고 바는 `{ groups, subs }` 를 든다.
 */
import type { BarOrder } from '../navigation/bar-groups'
import { STORAGE_KEYS } from './keys'
import { preferences, type PreferencesPort } from './ports'
import { prefsOf, type SaveSession } from './save-session'
import { enqueueChangedPreferenceRecords, enqueueChangedSetting, preferenceRecordIdOf } from './server-sync-queue'

/**
 * 저장된 값을 바가 드는 칸 이름으로. 없거나 JSON 이 깨졌으면 `null`. 모양 검사는 스토어가 한다.
 *
 * 기기 변환을 기다리지 않고 옛 이름(`{ groups, subs }`)도 읽는다. 셸이 변환보다 먼저 읽어 바를 그린다.
 *
 * @param prefs 읽을 Preferences. 손으로 적는 저장은 모아 둔 값을 읽게 자기 것을 줌
 */
export async function getBarOrder(prefs: PreferencesPort = preferences): Promise<unknown> {
  const raw = await prefs.get(STORAGE_KEYS.barOrder)
  if (raw === null) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return value
    const stored = value as { groupKeys?: unknown; subPageKeys?: unknown; groups?: unknown; subs?: unknown }
    if (!('groupKeys' in stored) && !('subPageKeys' in stored)) return value
    return { groups: stored.groupKeys, subs: stored.subPageKeys }
  } catch {
    return null
  }
}

/** 그룹마다 하위 페이지 차례의 대기 줄 하나. */
function subPageRecordsOf(subs: unknown): Map<string, unknown> {
  if (typeof subs !== 'object' || subs === null) return new Map()
  return new Map(Object.entries(subs).map(([group, pages]) => [preferenceRecordIdOf('bottomBarSubPageOrders', [group]), pages]))
}

/** 처음 동기화가 넣는 대기 줄 id. 저장 함수가 넣는 것과 같다. */
export async function subPageOrderSyncRecordIds(): Promise<string[]> {
  return [...subPageRecordsOf(((await getBarOrder()) as { subs?: unknown } | null)?.subs).keys()]
}

/** 서버는 그룹 목록 칸과 하위 페이지 차례의 그룹마다 고친다. 그래서 그 칸과 그룹마다 견주어 바뀐 것을 대기 표에 넣는다. */
export async function setBarOrder(order: BarOrder, session?: SaveSession): Promise<void> {
  const prefs = prefsOf(session)
  const before = (await getBarOrder(prefs)) as { groups?: unknown; subs?: unknown } | null
  await prefs.set(STORAGE_KEYS.barOrder, JSON.stringify({ groupKeys: order.groups, subPageKeys: order.subs }))
  await enqueueChangedSetting('barGroupKeys', before?.groups, order.groups, session)
  await enqueueChangedPreferenceRecords('bottomBarSubPageOrders', subPageRecordsOf(before?.subs), subPageRecordsOf(order.subs), session)
}
