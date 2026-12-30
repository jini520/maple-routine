/**
 * 넥슨 점검을 알리는 배너의 문구와, 점검 때문에 비어 있는 자리의 문구. 앱과 웹이 함께 쓴다. **사용자가 확정한 글자**라 임의로
 * 손대지 말 것. 공지 자리의 문구는 분류 이름이 들어가 `features/notice/notice-display.ts` 에 있다.
 */
import type { NexonMaintenanceScope } from '../../nexon/errors'

export const MAINTENANCE_BANNER_TITLE: Record<NexonMaintenanceScope, string> = {
  game: '메이플스토리 API 점검 중입니다.',
  api: '넥슨 Open API 점검 중입니다.',
}

export const MAINTENANCE_BANNER_DETAIL = '점검이 끝날 때까지 마지막으로 불러온 정보를 보여 줍니다.'

/** 이름 · 얼굴 · EXP 를 모르는 캐릭터 자리 */
export const MAINTENANCE_CHARACTER_TEXT = 'API 점검이 끝나면 캐릭터 정보가 갱신됩니다'

/** 고를 캐릭터가 하나도 없는 선택 칸 */
export const MAINTENANCE_PICK_TEXT = 'API 점검이 끝나면 고를 수 있습니다'
