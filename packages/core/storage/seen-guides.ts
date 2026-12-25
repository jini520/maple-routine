/**
 * 이 기기에서 본 튜토리얼의 이름. 닫은 안내처럼 서버와 맞추지 않고 데이터 삭제가 지우지 않는다.
 */
import { STORAGE_KEYS } from './keys'
import { preferences } from './ports'

/** 저장된 이름. 없거나 깨졌으면 아무것도 보지 않은 것이다. 저장소를 못 읽으면 던진다. */
export async function getSeenGuides(): Promise<readonly string[]> {
  const raw = await preferences.get(STORAGE_KEYS.seenGuides)
  if (raw === null) return []
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : []
  } catch {
    return []
  }
}

export async function setSeenGuides(names: readonly string[]): Promise<void> {
  await preferences.set(STORAGE_KEYS.seenGuides, JSON.stringify(names))
}
