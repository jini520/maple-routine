import { useEffect } from 'react'

import { enterTutorial, leaveTutorial, useTutorialStore } from './store'
import type { TutorialAnchor, TutorialPage, TutorialTopic } from './steps'

export interface TutorialPageState {
  /** 이 페이지가 지금 보이나. 거짓이 되면 서 있던 튜토리얼을 닫는다 */
  visible: boolean
  /** 내용을 다 불러왔나. 시작할 때만 보고, 도중에 거짓이 되어도 닫지 않는다 */
  ready: boolean
  /** 지금은 가리킬 것이 없는 주제 */
  absent?: readonly TutorialTopic[]
  /** 이 화면에 필요 없는 단계의 가리키는 곳 */
  omit?: readonly TutorialAnchor[]
}

/**
 * 페이지에 처음 들어왔을 때 그 페이지의 튜토리얼을 띄우는 훅.
 *
 * @example useTutorialPage('calculator', { visible: screenFocused, ready: characters.length > 0 })
 */
export function useTutorialPage(page: TutorialPage, { visible, ready, absent = [], omit = [] }: TutorialPageState): void {
  const idle = useTutorialStore((state) => state.run === null && state.holds === 0)
  const revision = useTutorialStore((state) => state.revision)
  const absentKey = absent.join(' ')
  const omitKey = omit.join(' ')

  useEffect(() => {
    if (!visible) return
    return () => leaveTutorial(page)
  }, [page, visible])

  useEffect(() => {
    if (!visible || !ready || !idle) return
    void enterTutorial(page, {
      absent: absentKey.split(' ') as TutorialTopic[],
      omit: omitKey.split(' ') as TutorialAnchor[],
    })
  }, [page, visible, ready, idle, revision, absentKey, omitKey])
}
