/**
 * 이 기기가 서버에서 받은 기록의 범위. Preferences 의 JSON 한 칸이다. 기록이 하나도 없는 기기가 로그인할 때 적고, 페이지를 열어 더 받을
 * 때마다 고친다.
 *
 * 칸이 없거나 깨졌으면 `null`, 곧 전부 받은 기기로 읽는다. 1.1.0+6 까지의 기기에는 이 칸이 없고 기록이 전부 있다.
 */
import { RECORD_GROUPS, type RecordGroup, type RecordScope } from '../lib/record-scope'
import { STORAGE_KEYS } from './keys'
import { preferences } from './ports'
import { getBossProfitDb } from './sqlite/db'

const DATE = /^\d{4}-\d{2}-\d{2}$/

const isDate = (value: unknown): value is string => typeof value === 'string' && DATE.test(value)

export async function getServerSyncScope(): Promise<RecordScope | null> {
  const raw = await preferences.get(STORAGE_KEYS.serverSyncScope)
  if (raw === null) return null
  try {
    const { from, weeks, whole } = JSON.parse(raw) as { from?: unknown; weeks?: unknown; whole?: unknown }
    if (!isDate(from) || !Array.isArray(weeks) || !weeks.every(isDate) || !Array.isArray(whole)) return null
    return { from, weeks, whole: whole.filter((group): group is RecordGroup => RECORD_GROUPS.includes(group)) }
  } catch {
    return null
  }
}

/** `null` 이면 전부 받은 기기로 적는다. */
export async function setServerSyncScope(scope: RecordScope | null): Promise<void> {
  if (scope === null) await preferences.remove(STORAGE_KEYS.serverSyncScope)
  else await preferences.set(STORAGE_KEYS.serverSyncScope, JSON.stringify(scope))
}

/** 받기가 나눠 받는 기록이 기기에 한 줄도 없는지. 하나라도 있으면 그 기기는 범위를 적지 않는다. */
export async function hasNoScopedRecords(): Promise<boolean> {
  const db = await getBossProfitDb()
  const { values } = await db.query(
    `SELECT EXISTS (SELECT 1 FROM boss_profit_entries) OR EXISTS (SELECT 1 FROM cashbook_entries)
         OR EXISTS (SELECT 1 FROM inventory_items) OR EXISTS (SELECT 1 FROM enhancement_totals) AS found`,
  )
  return Number(values?.[0]?.found ?? 1) === 0
}
