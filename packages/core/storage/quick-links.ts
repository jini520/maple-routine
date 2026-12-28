/**
 * today 빠른 이동의 구성(JSON 한 칸). 사용자가 고른 것이라 데이터 삭제가 지우지 않는다.
 *
 * 저장은 서버 칸과 같은 이름(`{ rowCount, keys }`)이고 화면은 `{ rows, ids }` 를 든다.
 */
import type { QuickLinksConfig } from '../types/quick-links'
import { STORAGE_KEYS } from './keys'
import { preferences, type PreferencesPort } from './ports'
import { whenRecordsReleased } from './record-hold'
import { prefsOf, type SaveSession } from './save-session'
import { enqueueChangedSetting } from './server-sync-queue'

/**
 * 저장된 값을 화면이 드는 칸 이름으로. 없거나 JSON 이 깨졌으면 `null`. 모양 검사는 스토어가 한다
 *
 * @param prefs 읽을 Preferences. 손으로 적는 저장은 모아 둔 값을 읽게 자기 것을 줌
 */
export async function getQuickLinks(prefs: PreferencesPort = preferences): Promise<unknown> {
  await whenRecordsReleased()
  const raw = await prefs.get(STORAGE_KEYS.quickLinks)
  if (raw === null) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return value
    const { rowCount, keys } = value as { rowCount?: unknown; keys?: unknown }
    return { rows: rowCount, ids: keys }
  } catch {
    return null
  }
}

/** 서버 칸 둘(줄 수 · 화면 목록)마다 견주어 바뀐 칸을 대기 표에 넣는다. */
export async function setQuickLinks(config: QuickLinksConfig, session?: SaveSession): Promise<void> {
  await whenRecordsReleased()
  const prefs = prefsOf(session)
  const before = (await getQuickLinks(prefs)) as { rows?: unknown; ids?: unknown } | null
  await prefs.set(STORAGE_KEYS.quickLinks, JSON.stringify({ rowCount: config.rows, keys: config.ids }))
  await enqueueChangedSetting('quickLinkRowCount', before?.rows, config.rows, session)
  await enqueueChangedSetting('quickLinkKeys', before?.ids, config.ids, session)
}
