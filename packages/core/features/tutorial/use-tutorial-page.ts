import { useEffect } from 'react'

import { enterTutorial, leaveTutorial, useTutorialStore } from './store'
import type { TutorialLayout, TutorialPage } from './steps'

export interface TutorialPageState {
  /** 이 페이지가 지금 보이나. 거짓이 되면 서 있던 튜토리얼을 닫는다 */
  visible: boolean
  /** 내용을 다 불러왔나. 시작할 때만 보고, 도중에 거짓이 되어도 닫지 않는다 */
  ready: boolean
  layout: TutorialLayout
}

/**
 * 페이지에 처음 들어왔을 때 그 페이지의 튜토리얼을 띄우는 훅.
 *
 * @example useTutorialPage('calculator', { visible: screenFocused, ready: characters.length > 0, layout: 'app' })
 */
export function useTutorialPage(page: TutorialPage, { visible, ready, layout }: TutorialPageState): void {
  const idle = useTutorialStore((state) => state.run === null && state.holds === 0)
  const revision = useTutorialStore((state) => state.revision)

  useEffect(() => {
    if (!visible) return
    return () => leaveTutorial(page)
  }, [page, visible])

  useEffect(() => {
    if (!visible || !ready || !idle) return
    void enterTutorial(page, layout)
  }, [page, visible, ready, idle, revision, layout])
}
