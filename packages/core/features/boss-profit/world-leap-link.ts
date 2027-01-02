/**
 * 월드 리프로 갈린 두 ocid 를 **잇는 순간**의 일.
 *
 * 연결은 리프한 기간에 같은 처치가 두 ocid 로 한 번씩 선 기록을 짝짓는 데 쓰인다. 이어지는 순간
 * 옛 캐릭터의 보스별 파티원 수 설정을 한 번 복사한다. 짝이 없는 캐릭터도 다음 주부터 새 캐릭터
 * 기록이 옛 설정을 읽어야 해서다.
 *
 * 저장소만 부른다. 리프 모달 스토어가 이 파일을 불러도 모듈 순환이 안 생긴다.
 */
import { getCachedCharacterBasic } from '../../storage/character-basic-cache'
import { copyMissingBossPartySettings } from '../../storage/boss-party-settings'
import { getCharacterProfilesByNames } from '../../storage/character-profiles'
import { linkCharacterWorldLeap } from '../../storage/character-world-leaps'
import type { SaveSession } from '../../storage/save-session'
import type { MapleCharacter } from '../../types'

/**
 * 옛 ocid 를 새 ocid 에 잇고, 처음 이을 때만 옛 캐릭터 설정을 새 캐릭터로 복사한다.
 *
 * @param session 월드 리프 확인의 저장이 주는 쓰는 곳. 주면 추적 목록과 함께 서버에 감
 */
export async function linkWorldLeap(fromOcid: string, toOcid: string, now: Date, session?: SaveSession): Promise<void> {
  if (await linkCharacterWorldLeap(fromOcid, toOcid, session)) {
    await copyMissingBossPartySettings(fromOcid, toOcid, now.toISOString(), session)
  }
}

/** 1.0.12 까지의 캐시에 남은 직업. 없거나 못 읽으면 `null` */
async function legacyJobClassOf(ocid: string): Promise<string | null> {
  const cached = await getCachedCharacterBasic(ocid).catch(() => null)
  return cached?.profile.jobClass ?? null
}

/**
 * 모달을 안 거친 리프를 **이름 · 직업 · 만든 날**로 잇는다. `character/list` 응답을 받은 자리에서 부른다.
 *
 * 방향은 목록이 정한다. 목록에 없는 스냅샷이 옛 캐릭터이고, 목록의 같은 이름 · 직업이 새 캐릭터다. 둘 다 목록에 있으면 판단할
 * 근거가 없어 안 잇는다. 옛 캐릭터 후보가 추적 목록이 아닌 것은 사용자가 옛 캐릭터를 `✕` 로 뺀 장면이 겨냥이라서다.
 *
 * 월드가 같으면 지우고 다시 만든 캐릭터라 안 잇고, 옛 월드를 모르면 가를 수 없어 안 잇는다.
 *
 * 이름은 옛 캐릭터가 내준 뒤 다른 캐릭터가 쓸 수 있어, 두 스냅샷이 만든 날을 모두 알면 같아야 잇는다. 하나라도 모르면 이
 * 조건은 건너뛴다. 이 칸 전에 리프한 옛 캐릭터는 다시 부를 수 없어 만든 날을 영영 모른다.
 *
 * 직업 칸이 생기기 전에 저장한 옛 프로필은 직업이 비어 있어 옛 캐시의 직업으로 견준다. 거기에도 없으면 안 잇는다.
 *
 * @param roster `character/list` 가 준 전 계정 캐릭터
 */
export async function linkWorldLeapsByNameAndJob(roster: readonly MapleCharacter[], now: Date): Promise<void> {
  const names = [...new Set(roster.map((character) => character.name))]
  if (names.length === 0) {
    return
  }

  const listed = new Set(roster.map((character) => character.ocid))
  const profiles = await getCharacterProfilesByNames(names)
  const createdDates = new Map(profiles.map((profile) => [profile.ocid, profile.createdDate ?? null]))
  for (const profile of profiles) {
    const worldKey = profile.worldKey ?? null
    if (listed.has(profile.ocid) || worldKey === null) continue
    const jobClass = profile.jobClass ?? (await legacyJobClassOf(profile.ocid))
    if (jobClass === null) continue

    const matches = roster.filter((character) => character.name === profile.name && character.jobClass === jobClass && character.worldKey !== worldKey)
    if (matches.length !== 1) continue

    const fromCreated = profile.createdDate ?? null
    const toCreated = createdDates.get(matches[0]!.ocid) ?? null
    if (fromCreated !== null && toCreated !== null && fromCreated !== toCreated) continue

    await linkWorldLeap(profile.ocid, matches[0]!.ocid, now)
  }
}
