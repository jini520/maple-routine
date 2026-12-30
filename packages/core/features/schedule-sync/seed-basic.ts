/**
 * 비어 있는 `characterBasic(ocid)` 캐시를 이미 아는 값으로 채우는 함수들.
 *
 * 메이플스토리 API 점검 중에는 `character/basic` 을 받지 못해서, 캐시가 빈 기기는 점검이 끝날 때까지 이름도 레벨도 보이지 못한다.
 * 이 캐시를 읽는 화면이 많아 화면마다 대신할 값을 찾게 하지 않고 캐시를 채운다. EXP 와 길드는 다른 곳에 없어 모르는 값으로 남는다.
 */
import type { CachedCharacterBasicEntry } from '../../storage/character-basic-cache'
import { getCharacterProfiles } from '../../storage/character-profiles'
import type { CharacterBasicProfile, MapleCharacter } from '../../types'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { readCharacterBasic } from './read-schedule'

/** 채운 값의 받은 시각. 표에 적힌 시각을 쓰면 5분 가드가 방금 받은 값으로 보고 EXP 를 다시 받지 않는 때가 생긴다. */
const NEVER_RECEIVED_AT = new Date(0)

/** 캐시가 비어 있을 때만 넣는다. 표를 읽는 사이에 넥슨에서 받은 값이 들어올 수 있어 넣기 직전에 본다. */
function putIfEmpty(ocid: string, profile: CharacterBasicProfile): void {
  if (readCharacterBasic(ocid) !== null) return
  queryClient.setQueryData<CachedCharacterBasicEntry>(
    queryKeys.characterBasic(ocid),
    { profile, cachedAt: NEVER_RECEIVED_AT.toISOString() },
    { updatedAt: NEVER_RECEIVED_AT.getTime() },
  )
}

/** 기기 표 `character_profiles` 의 값으로 빈 캐릭터를 채운다. 저장된 쿼리 캐시를 올린 뒤에 부른다. 던지지 않는다. */
export async function seedBasicsFromProfiles(ocids: readonly string[]): Promise<void> {
  const empty = ocids.filter((ocid) => readCharacterBasic(ocid) === null)
  const profiles = await getCharacterProfiles(empty).catch(() => new Map())
  for (const [ocid, { name, level, imageUrl, world, worldKey, jobClass, createdDate }] of profiles) {
    if (level === null) continue
    putIfEmpty(ocid, {
      name,
      level,
      imageUrl,
      accessFlag: false,
      ...(world === null ? {} : { world, worldKey }),
      ...(jobClass === null ? {} : { jobClass }),
      ...(createdDate == null ? {} : { createdDate }),
    })
  }
}

/** `character/list` 의 값과 기기 표의 얼굴로 빈 캐릭터를 채운다. 회차의 `character/basic` 이 실패했을 때 부른다. 던지지 않는다. */
export async function seedBasicFromList({ ocid, name, level, world, worldKey, jobClass }: MapleCharacter): Promise<void> {
  if (readCharacterBasic(ocid) !== null) return
  const known = (await getCharacterProfiles([ocid]).catch(() => new Map())).get(ocid)
  putIfEmpty(ocid, {
    name,
    level,
    imageUrl: known?.imageUrl ?? null,
    accessFlag: false,
    world,
    worldKey,
    jobClass,
    ...(known?.createdDate == null ? {} : { createdDate: known.createdDate }),
  })
}
