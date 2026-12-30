/**
 * 기록에 붙일 캐릭터 이름·얼굴을 찾는 **한 문**.
 *
 * 원천이 셋이라 갈라 두면 어긋난다. `character_profiles` 표가 지워지지 않는 스냅샷이고, 쿼리 캐시는
 * 추적 중인 캐릭터만 들며, 옛 Preferences 키(`characterBasicCache:{ocid}`)는 그 밖의 캐릭터 값이 남은
 * 마지막 자리다. 이 순서로 찾고, 찾은 것은 표에 심는다.
 *
 * **그 자가 치유가 곧 마이그레이션이다.** 이 표가 생기기 전 설치본은 표가 비어 있고 캐시만 차
 * 있다. 별도 이관 단계를 두면 그때 이미 추적에서 뺀 캐릭터는 그 단계가 훑을 목록에 없어 영영 안
 * 옮겨진다. 읽을 때 옮기면 화면에 뜨는 순간 옮겨진다.
 *
 * @example
 * const profiles = await resolveDisplayProfiles(displayOcids)
 * const name = profiles.get(record.ocid)?.name
 */
import { readCharacterBasic } from '../schedule-sync/read-schedule'
import { clearCachedCharacterBasic, getCachedCharacterBasic } from '../../storage/character-basic-cache'
import { getCharacterProfiles, saveCharacterProfile } from '../../storage/character-profiles'

export interface DisplayProfile {
  name: string
  /** 모르면 `null`. 넥슨 점검 중에 `character/list` 로 채운 캐릭터가 그렇다. */
  imageUrl: string | null
  /** 모르면 `null`. 월드별 결정석 집계가 이 부재를 구분한다. */
  world: string | null
  /** 월드 key. 모르면 `null` 이다. */
  worldKey: string | null
  /** 모르면 `null`. 캐릭터 정렬이 이 부재를 맨 뒤로 보낸다. */
  level: number | null
}

/**
 * 찾은 것만 담아 돌려준다. **못 찾은 `ocid` 는 결과에 안 든다.** `ocid` 는 사용자에게 아무 뜻도
 * 없는 문자열이라 그것을 이름 대신 적지 않고, 부르는 쪽이 그 부재를 보고 행을 안 만든다.
 */
export async function resolveDisplayProfiles(
  ocids: readonly string[],
): Promise<Map<string, DisplayProfile>> {
  const unique = [...new Set(ocids)]
  const profiles = new Map<string, DisplayProfile>()
  if (unique.length === 0) {
    return profiles
  }

  // 표 조회가 죽어도 화면은 서야 한다. 그때는 캐시가 아는 만큼 그린다.
  const snapshots = await getCharacterProfiles(unique).catch(() => new Map())
  for (const [ocid, snapshot] of snapshots) {
    profiles.set(ocid, {
      name: snapshot.name,
      imageUrl: snapshot.imageUrl,
      world: snapshot.world,
      worldKey: snapshot.worldKey,
      level: snapshot.level,
    })
  }

  const missing = unique.filter((ocid) => !profiles.has(ocid))
  await Promise.all(
    missing.map(async (ocid) => {
      const fromQuery = readCharacterBasic(ocid)
      const cached = fromQuery ?? (await getCachedCharacterBasic(ocid).catch(() => null))
      if (cached === null || cached.profile.name === '') {
        return
      }

      const profile: DisplayProfile = {
        name: cached.profile.name,
        imageUrl: cached.profile.imageUrl,
        world: cached.profile.world ?? null,
        worldKey: cached.profile.worldKey ?? null,
        level: cached.profile.level,
      }
      profiles.set(ocid, profile)
      // 얼굴 없이 채운 값은 심지 않는다. 표의 얼굴 칸은 비울 수 없다.
      const { imageUrl } = profile
      if (imageUrl === null) return
      // `updatedAt` 은 캐시가 적어 둔 시각이다. 지금 시각으로 쓰면 방금 받은 값처럼 보인다.
      // `jobClass` 는 `DisplayProfile` 에 없다. 이 화면이 안 그리는 값이지만 스냅샷은 들어야
      // 해서(월드 이전 판정이 읽는다) 캐시에서 따로 꺼낸다.
      try {
        await saveCharacterProfile({
          ocid,
          ...profile,
          imageUrl,
          jobClass: cached.profile.jobClass ?? null,
          createdDate: cached.profile.createdDate ?? null,
          updatedAt: cached.cachedAt,
        })
        // 값이 지워지지 않는 표로 옮겨졌으니 옛 키는 더 필요 없다. 표에 못 심었으면 남겨 다음 조회가 다시 옮긴다.
        if (fromQuery === null) await clearCachedCharacterBasic(ocid)
      } catch {
        // 스냅샷 쓰기 실패는 화면을 막지 않는다. 이름은 이미 찾았다.
      }
    }),
  )

  return profiles
}
