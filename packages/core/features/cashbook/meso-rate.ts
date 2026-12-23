/**
 * 사냥 계산기가 쓰는 메소 획득량의 오케스트레이션.
 *
 * 화면은 `nexon/` 도 `storage/` 도 직접 안 부른다. 여기서 하는 일은 넷이다. 키를 꺼내고 ·
 * 직업을 캐시에서 읽고 · 여섯을 부르고 · 성공하면 캐시에 남긴다.
 *
 * 부르는 계기는 시트에서 캐릭터를 고를 때와 입력 카드의 `인게임 데이터와 동기화` 를 누를 때 둘이다. 수정으로 열 때는
 * 안 부른다. 그 행에 적힌 그때의 값이 있고, 지금 값으로 다시 재면 옛 기록의 금액이 열 때마다 달라진다.
 */
import { credentialOfOcid } from '../auth/current-credential'
import { fetchMesoRate } from '../../nexon/meso-rate'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { readCharacterBasic } from '../schedule-sync/read-schedule'

/**
 * 읽었나 못 읽었나. 친 메소 획득량과 견줄 수 있는 값인지를 가른다.
 *
 * `read` 면 넥슨에서 읽은 값이고, `fallback` 이면 못 읽어 `percent` 가 마지막 성공값(없으면 `null` 이라 빈 칸)이다.
 * 친 값을 지우는 것은 `read` 가 그보다 클 때뿐이다. 마지막 성공값은 지금 세팅이 아닐 수 있어 친 값을 넘어서지 못한다.
 */
export type MesoRateLoad =
  | { kind: 'read'; percent: number }
  | { kind: 'fallback'; percent: number | null }

/**
 * 섀도어의 그리드를 세려면 직업 이름이 필요하다. 그 값은 `character/list` 가 캐시에 남겨 둔
 * 것이라 호출이 안 는다.
 *
 * 못 읽으면 `null` 이고 그 몫은 0 이 된다. 여기서 던지지 않는다. 직업을 몰라서 메획 전체를
 * 손입력으로 내리면 잃는 것이 더 크다.
 */
async function jobClassOf(ocid: string): Promise<string | null> {
  const cached = readCharacterBasic(ocid)
  return cached?.profile.jobClass ?? null
}

/**
 * 캐릭터의 마지막 성공값. 기한이 없다. 이 값은 사용자가 장비를 갈아입을 때만 변하고, 낡은 값이 쓰이는 곳은 못 읽었을 때의
 * 기본값 하나뿐이다. **0 은 값이다**(메획을 안 두른 부캐가 실제로 있다).
 */
function lastMesoRate(ocid: string): number | null {
  return queryClient.getQueryData<number>(queryKeys.mesoRate(ocid)) ?? null
}

export async function loadMesoRate(ocid: string): Promise<MesoRateLoad> {
  // 그 캐릭터가 속한 넥슨 계정의 자격으로 부른다. 자격이 없으면 **부르지도 않는다**. 401 을 만들면 그 사슬이 저장된 키를 지운다.
  const credential = await credentialOfOcid(ocid)
  if (credential === null) return { kind: 'fallback', percent: lastMesoRate(ocid) }

  try {
    const percent = await fetchMesoRate(credential, ocid, await jobClassOf(ocid))
    // 못 읽었을 때 칸의 값으로 쓰이는 자리라 NaN 이 새면 칸이 깨진다.
    if (Number.isFinite(percent) && percent >= 0) queryClient.setQueryData(queryKeys.mesoRate(ocid), percent)
    return { kind: 'read', percent }
  } catch {
    // 실패한 값으로 캐시를 덮지 않는다. 마지막 성공값이 사라지면 못 읽었을 때 칸이 빈다.
    return { kind: 'fallback', percent: lastMesoRate(ocid) }
  }
}
