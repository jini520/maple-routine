import type { TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { useTutorialPage, type TutorialPageState } from '@maple-routine/core/features/tutorial/use-tutorial-page'

import { useScreenFocused } from '../../hooks/useScreenFocused'
import { useScreenSettled } from '../../hooks/useScreenSettled'

/**
 * 화면의 튜토리얼을 띄우는 훅. 화면 전환이 끝난 뒤에 시작하고, 다른 화면으로 가면 닫는다.
 *
 * @example useScreenTutorial('calculator', { ready: board.loaded && selected !== null })
 */
export function useScreenTutorial(page: TutorialPage, { ready, ...rest }: Omit<TutorialPageState, 'visible'>): void {
  const visible = useScreenFocused()
  const settled = useScreenSettled()
  useTutorialPage(page, { visible, ready: ready && settled, ...rest })
}
