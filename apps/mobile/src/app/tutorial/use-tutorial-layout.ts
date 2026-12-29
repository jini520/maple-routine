import type { TutorialLayout } from '@maple-routine/core/features/tutorial/steps'

import { useScreenLayout } from '../../lib/screen-layout'
import { characterListWidth } from '../boss-profit/character-list-width'

/** 지금 화면 폭의 단계. 보스 수입 · 계산기가 캐릭터 목록을 왼쪽에 따로 두는 폭이면 `tablet` 이다 */
export function useTutorialLayout(): TutorialLayout {
  return characterListWidth(useScreenLayout()) === undefined ? 'app' : 'tablet'
}
