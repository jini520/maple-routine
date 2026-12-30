import { MAINTENANCE_PICK_TEXT } from '../nexon-maintenance/copy'
import { useNexonMaintenanceStore } from '../nexon-maintenance/store'

/**
 * 가계부 시트의 캐릭터 칸에 서는 자리표시자. 넥슨이 점검 중이라 고를 것이 하나도 없으면 점검이 끝나면 고를 수 있다고 말한다.
 *
 * 받는 캐릭터 칸은 보내는 캐릭터를 뺀 수가 아니라 시트가 받은 캐릭터 수를 넘긴다. 캐릭터가 하나뿐인 때는 점검 탓이 아니다.
 *
 * @param optionCount 고를 수 있는 캐릭터와 메이플 ID 의 수
 * @example placeholder={useCharacterPlaceholder(props.characters.length)}
 */
export function useCharacterPlaceholder(optionCount: number): string {
  const maintenance = useNexonMaintenanceStore((state) => state.active)
  return maintenance && optionCount === 0 ? MAINTENANCE_PICK_TEXT : '캐릭터 선택'
}
