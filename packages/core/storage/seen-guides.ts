/**
 * 이 기기에서 본 튜토리얼. 닫은 안내처럼 서버와 맞추지 않고 데이터 삭제가 지우지 않는다.
 */
import { STORAGE_KEYS } from './keys'
import { preferences } from './ports'

export interface SeenGuides {
  /** 다시 띄우지 않을 튜토리얼의 이름 */
  seen: readonly string[]
  /** `튜토리얼 다시 보기` 를 눌렀나. 참이면 쓴 적이 있는 기능의 튜토리얼도 띄운다 */
  replay: boolean
}

const NONE: SeenGuides = { seen: [], replay: false }

/** 저장된 값. 없거나 깨졌으면 아무것도 보지 않은 것이다. 저장소를 못 읽으면 던진다. */
export async function getSeenGuides(): Promise<SeenGuides> {
  const raw = await preferences.get(STORAGE_KEYS.seenGuides)
  if (raw === null) return NONE
  try {
    const value = JSON.parse(raw) as { seen?: unknown; replay?: unknown } | null
    if (value === null || !Array.isArray(value.seen)) return NONE
    return { seen: value.seen.filter((name): name is string => typeof name === 'string'), replay: value.replay === true }
  } catch {
    return NONE
  }
}

export async function setSeenGuides(value: SeenGuides): Promise<void> {
  await preferences.set(STORAGE_KEYS.seenGuides, JSON.stringify(value))
}
