/**
 * 회차의 캐릭터 칸이 그리는 캐릭터. 회차 카드는 보스를 캐릭터별로 묶어 여기서 만들고, today 위젯은 뷰모델이 같은 모양으로 넘긴다.
 */
import { groupBossesByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

/** 칸 하나가 그리는 캐릭터 */
export interface OccurrenceCharacter {
  ocid: string
  name: string
  imageUrl: string | null
  /** 월드 key. 모르면 엠블럼 자리를 비운다 */
  worldKey: string | null
  /** 이 캐릭터가 도는 보스. 도는 차례대로 */
  bosses: PartyAppointmentBoss[]
}

/** 화면이 `ocid` 로 찾아 넘기는 캐릭터 정보 */
export type OccurrenceCharacterInfo = Pick<OccurrenceCharacter, 'name' | 'imageUrl' | 'worldKey'>

/**
 * 회차의 보스를 캐릭터를 처음 고른 순서로 묶어 칸 하나씩의 캐릭터로 만든다. 모르는 캐릭터는 이름 없이 선다.
 *
 * @param characters `ocid` → 캐릭터 정보
 */
export function occurrenceCharactersOf(
  bosses: readonly PartyAppointmentBoss[],
  characters: ReadonlyMap<string, OccurrenceCharacterInfo>,
): OccurrenceCharacter[] {
  return groupBossesByCharacter(bosses).map((group) => {
    const info = characters.get(group.ocid)
    return { ...group, name: info?.name ?? '', imageUrl: info?.imageUrl ?? null, worldKey: info?.worldKey ?? null }
  })
}
