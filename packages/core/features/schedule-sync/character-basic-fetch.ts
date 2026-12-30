import type { NexonCredential } from '../../types/auth'
import { worldKeyOfApiName } from '../../lib/world/worlds'
import { fetchCharacterBasic } from '../../nexon/character'
import type { CachedCharacterBasicEntry } from '../../storage/character-basic-cache'
import { saveCharacterProfile } from '../../storage/character-profiles'
import { markScheduleProbeUnavailable } from '../../storage/schedule-probe-ledger'
import type { CharacterBasicProfile, MapleCharacter } from '../../types'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { readCharacterBasic } from './read-schedule'

/**
 * `character/basic` 의 공유 통과 지점.
 *
 * 같은 요청이 두 곳에서 나간다. 캐릭터 피커(`character-roster`) · 동기화 편승 갱신
 * (`schedule-sync` 의 `refreshCharacterBasics`). 엔드포인트·파라미터·응답이 완전히 같고
 * 소비하는 필드만 달라서, 한 바퀴에 같은 캐릭터로 여러 번이 나간다.
 *
 * 호출부마다 이미 받았는지를 판단하게 하지 않고 경로 하나로 접는다. 그래야 호출자끼리 서로를
 * 몰라도 접힌다. 받은 값은 쿼리 캐시 `characterBasic(ocid)` 에만 든다. 화면과 동기화가 그 캐시를 본다.
 *
 * 절감의 값은 호출 수 자체가 아니라 429 확률을 낮춰 조회 원장이 채워질 확률을 올리는 것이다.
 * 자격 스윕은 실패를 원장에 기록하지 않으므로 429 가 나면 다음 화면이 같은 13일을 처음부터
 * 다시 훑고 그게 또 429 를 부른다.
 */

/**
 * 5분인 이유는 둘이다.
 *
 * 1. 온보딩 한 바퀴(계정 선택 → 예열 → 모드 선택 → 피커)를 여유 있게 덮는다. 3분이면 모드
 *    선택에서 오래 머무는 사이 만료돼 피커가 전원을 다시 부른다.
 * 2. 동기화 TTL(`SYNC_TTL_MS`)보다 길면 안 된다. 이 가드는 동기화 게이트를 통과한 회차에서만 만나는 둘째
 *    문이라, 길면 편승 갱신이 경계에서 건너뛰어진다. 같으면 괜찮다. 기준 시각(`now`)을 회차 안에서 잡아 회차 쿼리가
 *    끝난 시각보다 앞서므로, 신선한 시간이 지나 도는 회차에서는 늘 이 시간이 지나 있다.
 */
export const CHARACTER_BASIC_TTL_MS = 5 * 60 * 1000

/**
 * 파싱 불가·미래 시각은 **만료로 취급한다**. 손상된 값이나 기기 시계 되감기가 캐시를 영구히
 * 신선한 것으로 만들면 안 된다. 경계는 배타적이라 정확히 5분이면 만료다.
 */
function isFresh(cachedAt: string, now: Date): boolean {
  const at = Date.parse(cachedAt)
  if (!Number.isFinite(at)) {
    return false
  }

  const elapsed = now.getTime() - at
  return elapsed >= 0 && elapsed < CHARACTER_BASIC_TTL_MS
}

/** 받은 지 5분 안이라 넥슨을 부르지 않고 캐시를 쓸 캐릭터인가 */
export function isCharacterBasicFresh(ocid: string, now: Date): boolean {
  const cached = readCharacterBasic(ocid)
  return cached !== null && isFresh(cached.cachedAt, now)
}

/**
 * 호출 하나의 예외.
 *
 * `force` 는 TTL 을 건너뛰고 무조건 받는다. 여는 자리는 today 의 대표 캐릭터 하나뿐이다. 그
 * 화면이 EXP 를 그리는 캐릭터가 그것이라, 5분 안이면 새로고침을 눌러도 숫자가 안 움직였다.
 * 전원에 켜면 추적 45명 계정에서 새로고침 한 번이 45건이 된다.
 */
export interface FetchCharacterBasicOptions {
  force?: boolean
}

function putInQueryCache(ocid: string, entry: CachedCharacterBasicEntry): void {
  queryClient.setQueryData(queryKeys.characterBasic(ocid), entry, { updatedAt: new Date(entry.cachedAt).getTime() })
}

/**
 * 지워지지 않는 스냅샷에도 같은 값을 남긴다. 이름이 사라지면 기록에서 행을 만드는 자리가 그 ocid 를 건너뛰어 지운 적 없는 과거
 * 수익이 화면에서 사라진다. 한 번이라도 조회된 캐릭터는 추적을 해제해도 이름과 얼굴을 갖는다.
 *
 * 실패는 삼킨다. 이 저장은 호출부가 기다리는 값이 아니라 뒷정리라, 못 썼다고 조회가 실패하면 안 된다.
 */
async function saveSnapshot(ocid: string, { profile, cachedAt }: CachedCharacterBasicEntry): Promise<void> {
  // 표의 얼굴 칸은 비울 수 없다. 넥슨에서 받은 값에는 얼굴이 늘 있다.
  if (profile.imageUrl === null) return
  await saveCharacterProfile({
    ocid,
    name: profile.name,
    imageUrl: profile.imageUrl,
    world: profile.world ?? null,
    worldKey: profile.worldKey ?? null,
    level: profile.level,
    // 월드 이전 판정이 읽는다. 출처는 `character/list` 라 이 경로에서만 알 수 있고, 모르면
    // UPSERT 의 COALESCE 가 이미 박아 둔 값을 지킨다.
    jobClass: profile.jobClass ?? null,
    createdDate: profile.createdDate ?? null,
    updatedAt: cachedAt,
  }).catch(() => undefined)
}

/**
 * `character/basic` 을 받아 쿼리 캐시와 스냅샷에 쓴다.
 *
 * @param listed `character/list` 가 준 이름과 직업. 닉네임을 바꾼 뒤에도 `character/basic` 은 옛 이름을 줘서 이름은 목록의 것을
 *   쓰고, 직업은 `character/basic` 에 없다. 모르면 넘기지 않는다. 그때는 받은 이름과 캐시에 있던 직업을 쓴다
 */
export async function fetchCharacterBasicCached(
  credential: NexonCredential,
  ocid: string,
  now: Date,
  listed?: Pick<MapleCharacter, 'name' | 'jobClass'>,
  options?: FetchCharacterBasicOptions,
): Promise<CharacterBasicProfile> {
  const cached = readCharacterBasic(ocid)
  if (cached !== null && options?.force !== true && isFresh(cached.cachedAt, now)) {
    if (!listed?.name || listed.name === cached.profile.name) return cached.profile
    const renamed = { ...cached, profile: { ...cached.profile, name: listed.name } }
    putInQueryCache(ocid, renamed)
    await saveSnapshot(ocid, renamed)
    return renamed.profile
  }

  // 실패는 캐시로 폴백하지 않고 그대로 던진다. 호출부들이 그 예외에 판정을 걸고 있다.
  // 400 `OPENAPI00003` 로 계정의 조회 불가를 확정하고 401·429 는 전역 실패로 갈라진다.
  // 여기서 삼키면 그 판정이 통째로 죽는다.
  const fetched = await fetchCharacterBasic(credential, ocid, worldKeyOfApiName)

  const jobClass = listed?.jobClass ?? cached?.profile.jobClass
  const profile: CharacterBasicProfile = {
    ...fetched,
    name: listed?.name || fetched.name,
    ...(jobClass === undefined ? {} : { jobClass }),
  }

  // cachedAt 은 호출부가 이미 잡아둔 `now` 다(여기서 시계를 다시 읽지 않는다). 판정이 결정적이고,
  // 오차는 항상 TTL 이 짧아지는 보수적인 방향으로만 난다.
  // 여기가 앱 전체의 basic 통과 지점이라, 캐릭터 관리가 받은 레벨도 today 에 닿는다.
  const entry = { profile, cachedAt: now.toISOString() }
  putInQueryCache(ocid, entry)
  await saveSnapshot(ocid, entry)

  // 여기 왔다는 것은 `character/basic` 이 **캐릭터를 줬다**는 뜻이다(안 주면 위에서 던진다).
  // 조회 불가로 굳어 있던 캐릭터가 다시 살아나면 이 한 줄이 그 표식을 내린다. 표식이 사는 곳은
  // 조회 원장이고(400 `OPENAPI00003` 도 거기 쓴다) 같은 사실의 출처가 하나여야 한다.
  await markScheduleProbeUnavailable(ocid, false).catch(() => undefined)

  return profile
}
