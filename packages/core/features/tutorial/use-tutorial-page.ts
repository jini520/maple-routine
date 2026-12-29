import { useEffect } from 'react'

import { enterTutorial, leaveTutorial, useTutorialStore } from './store'
import type { TutorialLayout, TutorialPage } from './steps'

export interface TutorialPageState {
  /** 이 페이지가 지금 보이나. 거짓이 되면 서 있던 튜토리얼을 닫는다 */
  visible: boolean
  /** 내용을 다 불러왔나. 시작할 때만 보고, 도중에 거짓이 되어도 닫지 않는다 */
  ready: boolean
  layout: TutorialLayout
  /** 시작을 미루는 함수. 앱이 화면 전환이 끝나기를 기다린다. 없으면 바로 시작한다 */
  defer?: (start: () => void) => void
}

const isIdle = ({ run, holds }: { run: unknown; holds: number }): boolean => run === null && holds === 0

/** 추적하는 캐릭터를 그리는 페이지가 내용을 다 불러왔나. 추적하는 캐릭터가 없으면 더 불러올 것이 없다 */
export function hasLoadedCharacters(trackedOcids: readonly string[] | null, characters: readonly unknown[]): boolean {
  return trackedOcids !== null && (trackedOcids.length === 0 || characters.length > 0)
}

/**
 * 페이지에 처음 들어왔을 때 그 페이지의 튜토리얼을 띄우는 훅.
 *
 * @example useTutorialPage('calculator', { visible: screenFocused, ready: board.loaded, layout: 'app' })
 */
export function useTutorialPage(page: TutorialPage, { visible, ready, layout, defer }: TutorialPageState): void {
  useEffect(() => {
    if (!visible) return
    return () => leaveTutorial(page)
  }, [page, visible])

  // 스토어를 훅으로 읽으면 튜토리얼이 뜨고 닫힐 때마다 페이지 전체가 다시 그려진다.
  useEffect(() => {
    if (!visible || !ready) return
    let live = true
    const enter = (): void => {
      if (live && isIdle(useTutorialStore.getState())) void enterTutorial(page, layout)
    }
    const start = (): void => (defer === undefined ? enter() : defer(enter))
    start()
    const unsubscribe = useTutorialStore.subscribe((state, before) => {
      if (isIdle(state) && !isIdle(before)) start()
    })
    return () => {
      live = false
      unsubscribe()
    }
  }, [page, visible, ready, layout, defer])
}
