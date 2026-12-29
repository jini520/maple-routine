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

/** 추적하는 캐릭터를 그리는 페이지가 내용을 다 불러왔나. 추적하는 캐릭터가 없으면 더 불러올 것이 없다 */
export function hasLoadedCharacters(trackedOcids: readonly string[] | null, characters: readonly unknown[]): boolean {
  return trackedOcids !== null && (trackedOcids.length === 0 || characters.length > 0)
}

/**
 * 페이지에 처음 들어왔을 때 그 페이지의 튜토리얼을 띄우는 훅.
 *
 * @example useTutorialPage('calculator', { visible: screenFocused, ready: board.loaded, layout: 'app' })
 */
export function useTutorialPage(page: TutorialPage, { visible, ready, layout }: TutorialPageState): void {
  const idle = useTutorialStore((state) => state.run === null && state.holds === 0)

  useEffect(() => {
    if (!visible) return
    return () => leaveTutorial(page)
  }, [page, visible])

  useEffect(() => {
    if (!visible || !ready || !idle) return
    void enterTutorial(page, layout)
  }, [page, visible, ready, idle, layout])
}
