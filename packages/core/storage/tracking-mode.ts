import { preferences } from './ports'
import { STORAGE_KEYS } from './keys'
import { whenRecordsReleased } from './record-hold'
import { prefsOf, type SaveSession } from './save-session'
import { enqueueChangedSetting } from './server-sync-queue'

export type TrackingMode = 'auto' | 'manual'

// 저장된 값이 없거나 알 수 없는 값이면 null 이다. 읽는 곳은 모두 `?? 'auto'` 로 자동을 쓴다.
export async function getTrackingMode(): Promise<TrackingMode | null> {
  await whenRecordsReleased()
  const value = await preferences.get(STORAGE_KEYS.trackingType)
  if (value === 'manual' || value === 'auto') {
    return value
  }
  return null
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setTrackingMode(mode: TrackingMode, session?: SaveSession): Promise<void> {
  await whenRecordsReleased()
  const prefs = prefsOf(session)
  const before = await prefs.get(STORAGE_KEYS.trackingType)
  await prefs.set(STORAGE_KEYS.trackingType, mode)
  await enqueueChangedSetting('trackingType', before, mode, session)
}
