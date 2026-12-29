/**
 * 기록 시작일과, 시작일을 옮길 수 있는 끝을 정하는 가장 이른 손입력. 시작일 앞에 넥슨에서 받은 기록은 화면에서 숨는다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { resetWeekStartOf } from '../lib/calendar'
import { periodStartDateKey } from '../lib/boss/boss-profit-period'
import { periodKeyOfCode } from '../lib/boss/period-code'
import { STORAGE_KEYS } from './keys'
import { preferences } from './ports'
import { whenRecordsReleased } from './record-hold'
import { prefsOf, type SaveSession } from './save-session'
import { enqueueChangedSetting } from './server-sync-queue'
import { getBossProfitDb } from './sqlite/db'

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

export async function getDataStartDate(): Promise<string | null> {
  await whenRecordsReleased()
  const value = await preferences.get(STORAGE_KEYS.dataStartDate)
  return value !== null && DATE_KEY.test(value) ? value : null
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setDataStartDate(dateKey: string, session?: SaveSession): Promise<void> {
  await whenRecordsReleased()
  const prefs = prefsOf(session)
  const before = await prefs.get(STORAGE_KEYS.dataStartDate)
  await prefs.set(STORAGE_KEYS.dataStartDate, dateKey)
  await enqueueChangedSetting('dataStartDate', before, dateKey, session)
}

/** 시작 주 목요일. 보스 기록이 이 날 앞의 기간이면 화면에서 숨는다. 시작일이 없으면 `null` */
export async function getStartWeekKey(): Promise<string | null> {
  const startDateKey = await getDataStartDate()
  return startDateKey === null ? null : resetWeekStartOf(startDateKey)
}

/** 온보딩 기록 시작일 화면에 들어갔고 아직 시작하기를 안 눌렀나. */
export async function getDataStartOnboardingPending(): Promise<boolean> {
  return (await preferences.get(STORAGE_KEYS.dataStartOnboardingPending)) === 'true'
}

export async function setDataStartOnboardingPending(pending: boolean): Promise<void> {
  if (pending) await preferences.set(STORAGE_KEYS.dataStartOnboardingPending, 'true')
  else await preferences.remove(STORAGE_KEYS.dataStartOnboardingPending)
}

/** 가장 이른 손입력의 날. 가계부 기록과 보스 기록(드롭 · 직접 완료)은 시작일을 옮길 수 있는 끝을 다르게 정해 따로 든다. */
export interface EarliestHandEntries {
  /** 가장 이른 가계부 수입 · 지출 기록의 날 */
  cashbookDateKey: string | null
  /** 드롭을 적은 처치와 직접 완료 가운데 가장 이른 잡은 날. 잡은 날을 모르면 그 기간의 첫날이다 */
  bossDateKey: string | null
}

/** 넥슨에서 받은 자동 처치는 숨겨도 꼬이는 것이 없어 세지 않는다. 드롭을 적은 처치는 자동이어도 센다. */
export async function getEarliestHandEntries(): Promise<EarliestHandEntries> {
  const db = await getBossProfitDb()
  const [cashbook, boss] = await Promise.all([
    db.query('SELECT MIN(date) AS date FROM cashbook_entries'),
    db.query(
      `SELECT DISTINCT e.period_code, e.cleared_date FROM boss_profit_entries e
        WHERE e.clear_recorded_by = 'manual' OR EXISTS (SELECT 1 FROM boss_drops d WHERE d.profit_entry_id = e.id)`,
    ),
  ])
  const cashbookDateKey = ((cashbook.values ?? [])[0]?.date as string | null | undefined) ?? null
  let bossDateKey: string | null = null
  for (const row of boss.values ?? []) {
    const periodKey = periodKeyOfCode(row.period_code as string)
    if (periodKey === null) continue
    const dateKey = (row.cleared_date as string | null) ?? periodStartDateKey(periodKey)
    if (bossDateKey === null || dateKey < bossDateKey) bossDateKey = dateKey
  }
  return { cashbookDateKey, bossDateKey }
}
