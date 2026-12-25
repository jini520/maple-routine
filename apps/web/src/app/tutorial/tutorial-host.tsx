'use client'

import { useTutorialStore } from '@maple-routine/core/features/tutorial/store'

import { TutorialLayer } from './tutorial-layer'

/** 튜토리얼이 서는 곳. 셸의 로그인 층에 하나를 둔다. 튜토리얼이 가리키지 않는 창이 서 있는 동안은 그리지 않는다 */
export function TutorialHost() {
  const run = useTutorialStore((state) => state.run)
  const held = useTutorialStore((state) => state.holds > 0)
  return run === null || held ? null : <TutorialLayer key={run.page} run={run} />
}
