/**
 * 기록과 상관없는 화면에서 미룬 일을 다른 종류의 화면으로 옮겨 갈 때 하는 규칙. 부팅에서 한 번 건다.
 *
 * 그 화면에서는 앱으로 돌아와도 스케줄 회차를 받지 않고(`scheduleRoundOptions`) 대기실도 묻지 않는다(`returnToWaitingRoom`).
 * 돌아온 것은 기억해 두고, 옮겨 갈 때 대기실을 먼저 묻고 회차를 한 번 받는다. 대기실이 먼저여야 기다리라는 답이 오면 회차의
 * 요청이 그 뒤에 선다.
 */
import { focusManager } from '@tanstack/react-query'

import { refetchRoundSkippedOnReturn } from '../schedule-sync/schedule-query'
import { askDeferredWaitingRoom } from '../server-waiting-room/store'
import { currentScreenKind, subscribeScreenKind } from './kind'

/**
 * @returns 규칙을 떼는 함수
 * @example startScreenKindRules() // 대기실을 처음 묻는 `startWaitingRoom` 다음
 */
export function startScreenKindRules(): () => void {
  let returnedOnOther = false
  const stopFocus = focusManager.subscribe((focused) => {
    if (focused && currentScreenKind() === 'other') returnedOnOther = true
  })
  const stopKind = subscribeScreenKind((kind) => {
    if (kind === null || kind === 'other') return
    askDeferredWaitingRoom()
    if (!returnedOnOther) return
    returnedOnOther = false
    void refetchRoundSkippedOnReturn()
  })
  return () => {
    stopFocus()
    stopKind()
  }
}
