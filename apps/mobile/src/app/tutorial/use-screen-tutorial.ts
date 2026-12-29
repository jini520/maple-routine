import { useEffect, useState } from 'react'

import type { TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { useTutorialPage, type TutorialPageState } from '@maple-routine/core/features/tutorial/use-tutorial-page'

import { useRunAfterTransition } from '../../hooks/useRunAfterTransition'
import { useScreenFocused } from '../../hooks/useScreenFocused'
import { useScreenSettled } from '../../hooks/useScreenSettled'
import { useTutorialLayout } from './use-tutorial-layout'

/** 탭처럼 전환 없이 열리는 화면에서 전환의 끝을 기다리는 시간. 화면을 미는 전환보다 길어야 한다 */
const NO_TRANSITION_MS = 600

/**
 * 화면의 튜토리얼을 띄우는 훅. 화면 전환이 끝난 뒤에 시작하고, 다른 화면으로 가면 닫는다.
 *
 * @example useScreenTutorial('calculator', { ready: board.loaded })
 */
export function useScreenTutorial(page: TutorialPage, { ready }: Pick<TutorialPageState, 'ready'>): void {
  const visible = useScreenFocused()
  const settled = useScreenSettled()
  const runAfterTransition = useRunAfterTransition()
  // 화면을 처음 그릴 때는 전환이 시작했다는 신호가 아직 오지 않아 `settled` 가 참이다.
  const [entered, setEntered] = useState(false)
  useEffect(() => runAfterTransition(() => setEntered(true), NO_TRANSITION_MS), [runAfterTransition])
  const layout = useTutorialLayout()
  useTutorialPage(page, { visible, ready: ready && entered && settled, layout })
}
