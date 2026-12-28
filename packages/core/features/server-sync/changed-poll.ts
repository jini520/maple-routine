/**
 * 기록을 적는 화면이 보이는 동안 서버에 바뀐 것이 있는지 묻고, 있다는 답에만 동기화를 깨운다. 다른 기기에서 적은 기록이 화면을 켜 둔
 * 채로도 들어온다.
 *
 * 기록을 적는 화면으로 들어설 때와 앱이 앞으로 돌아올 때 한 번 묻고, 서버가 답한 초가 지날 때마다 다시 묻는다. 서버는 바쁘면 그 초를
 * 늘려 답한다. 대기실에서 기다리는 동안과 잠금 화면이 떠 있는 동안, 동기화가 도는 중에는 그 차례를 건너뛴다.
 */
import { focusManager } from '@tanstack/react-query'

import { askSyncChanged } from '../../server/sync'
import { getServerSyncCursors } from '../../storage/server-sync-cursors'
import { currentScreenKind, subscribeScreenKind } from '../screen-kind/kind'
import { useServerMaintenanceStore } from '../server-maintenance/store'
import { useWaitingRoomStore } from '../server-waiting-room/store'
import { isFirstSyncLocked, useFirstSyncLockStore } from './first-sync-lock'
import { isServerSyncRecent, kickServerSync } from './kick'

/**
 * 받는 중에 저장한 기록이 대기 표에 들어가지 않는 틈을 고치기 전에는 끈다. 10초마다 물으면 화면을 쓰는 도중에 받기가 도는 일이 늘어
 * 그 틈이 지금보다 자주 열린다. 셸이 이 값이 참일 때만 타이머를 건다.
 */
export const CHANGED_POLL_ENABLED = false

/** 서버의 답을 못 받았을 때 다시 묻기까지 쉬는 초. 서버의 평소 답과 같다 */
const DEFAULT_SECONDS = 10

function blocked(): boolean {
  return (
    useWaitingRoomStore.getState().waiting ||
    useServerMaintenanceStore.getState().locked ||
    isFirstSyncLocked(useFirstSyncLockStore.getState()) ||
    isServerSyncRecent(0)
  )
}

/**
 * 묻는 타이머를 건다. 셸이 앱이 준비된 뒤 한 번 부른다.
 *
 * @returns 타이머를 멈추는 함수
 * @example useEffect(() => (isReady && CHANGED_POLL_ENABLED ? startChangedPoll() : undefined), [isReady])
 */
export function startChangedPoll(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  let asking = false
  let stopped = false
  /** 이 경로가 없는 서버다. 이 실행 동안 다시 묻지 않는다 */
  let missing = false
  /** 마지막으로 동기화를 깨운 때의 번호. 깨운 동기화가 번호를 올리지 못했으면 같은 번호로는 다시 깨우지 않는다 */
  let kickedFor: string | null = null

  const active = (): boolean => !stopped && !missing && currentScreenKind() === 'record' && focusManager.isFocused()
  const clear = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  /** @returns 다시 물을 때까지 쉴 초. 다시 묻지 않으면 `null` */
  const ask = async (): Promise<number | null> => {
    if (blocked()) return DEFAULT_SECONDS
    const { nexonAccount, mapleIds } = await getServerSyncCursors()
    // 받은 적이 없는 기기는 물을 번호가 없다. 처음 받기는 평소의 동기화가 한다.
    if (nexonAccount === null && Object.keys(mapleIds).length === 0) return DEFAULT_SECONDS
    const answer = await askSyncChanged({ nexonAccount, mapleIds })
    if (answer.outcome === 'missing') {
      missing = true
      return null
    }
    if (answer.outcome !== 'answered') return DEFAULT_SECONDS
    if (answer.changed) {
      const sent = JSON.stringify({ nexonAccount, mapleIds })
      if (sent !== kickedFor) {
        kickedFor = sent
        void kickServerSync()
      }
    }
    return answer.nextSeconds
  }

  const tick = async (): Promise<void> => {
    clear()
    if (asking || !active()) return
    asking = true
    let seconds: number | null
    try {
      seconds = await ask().catch(() => DEFAULT_SECONDS)
    } finally {
      asking = false
    }
    if (seconds !== null && active() && timer === null) timer = setTimeout(() => void tick(), seconds * 1000)
  }

  /** 묻던 중이 아니었으면 바로 묻고, 묻지 않을 때가 됐으면 멈춘다 */
  let wasActive = false
  const sync = (): void => {
    const now = active()
    if (now && !wasActive) void tick()
    if (!now) clear()
    wasActive = now
  }

  const stops = [subscribeScreenKind(sync), focusManager.subscribe(sync)]
  sync()
  return () => {
    stopped = true
    clear()
    for (const stop of stops) stop()
  }
}
