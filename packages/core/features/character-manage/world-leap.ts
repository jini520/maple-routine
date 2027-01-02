import type { MapleCharacter } from '../../types'

/** 조회할 수 없게 된 추적 캐릭터에 대해 마지막으로 아는 것. 출처는 지워지지 않는 `character_profiles` 다 */
export interface StrandedCharacter {
  ocid: string
  name: string
  /** 옛 월드의 API 이름. 모달이 표 이름을 못 찾을 때 적는다 */
  world: string | null
  /** 옛 월드 key. 짝의 월드와 견준다 */
  worldKey: string | null
  jobClass: string | null
  level: number | null
  /** 저장된 얼굴 그림. 모르면 `null` */
  imageUrl: string | null
}

/**
 * 월드를 옮긴 것으로 보이는 캐릭터 하나.
 *
 * `alreadyTracked` 는 옮겨간 캐릭터를 사용자가 이미 추적 목록에 더한 경우다. 바꿀 것은 없고 옛 ocid 를 빼는 일만 남는다.
 */
export interface WorldLeapNotice {
  kind: 'confirmed' | 'alreadyTracked'
  from: StrandedCharacter
  to: MapleCharacter
}

/**
 * 조회할 수 없게 된 추적 캐릭터가 월드를 옮긴 것인지의 판정. 저장소와 네트워크를 부르지 않는 순수 함수.
 *
 * 월드 이전은 ocid 를 새로 만들어 두 ocid 를 잇는 값이 없다. 캐릭터 이름은 게임 전체에서 하나라, 이름 · 직업이 같은 캐릭터가 다른
 * 월드에 하나 있으면 옮긴 것으로 본다. 지우거나 오래 접속하지 않은 캐릭터에는 그런 짝이 없다.
 *
 * 옛 월드나 옛 직업을 모르면 견줄 수 없어 `null` 이다. 짝이 같은 월드에 있으면 지우고 다시 만든 캐릭터다. 레벨은 리프 뒤에 오르기만
 * 해서 옛 레벨보다 낮은 캐릭터는 짝이 아니고, 옛 레벨을 모르면 견주지 않는다.
 *
 * @param roster `character/list` 가 준 모든 계정의 캐릭터. 한 계정만 넘기면 계정을 넘은 리프를 놓친다
 * @param trackedOcids 지금 추적 중인 ocid
 * @returns 짝이 없거나 둘 이상이면 `null`
 */
export function detectWorldLeap(
  stranded: StrandedCharacter,
  roster: readonly MapleCharacter[],
  trackedOcids: ReadonlySet<string>,
): WorldLeapNotice | null {
  if (stranded.worldKey === null || stranded.jobClass === null) return null

  const matches = roster.filter(
    (character) =>
      character.name === stranded.name &&
      character.jobClass === stranded.jobClass &&
      character.ocid !== stranded.ocid &&
      character.worldKey !== stranded.worldKey &&
      (stranded.level === null || character.level >= stranded.level),
  )
  if (matches.length !== 1) return null

  const to = matches[0]!
  return { kind: trackedOcids.has(to.ocid) ? 'alreadyTracked' : 'confirmed', from: stranded, to }
}
