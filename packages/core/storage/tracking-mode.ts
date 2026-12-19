import { preferences } from './ports'
import { STORAGE_KEYS } from './keys'
import { whenRecordsReleased } from './record-hold'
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

export async function setTrackingMode(mode: TrackingMode): Promise<void> {
  await whenRecordsReleased()
  const before = await preferences.get(STORAGE_KEYS.trackingType)
  await preferences.set(STORAGE_KEYS.trackingType, mode)
  await enqueueChangedSetting('trackingType', before, mode)
}
