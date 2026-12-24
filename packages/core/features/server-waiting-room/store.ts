/**
 * 서버 대기실. 서버가 바쁘면 차례가 올 때까지 앱과 웹을 막고, 그동안 우리 서버로 가는 요청을 멈춘다. `AppShell` 과 웹 셸이 이것을
 * 구독해 대기실을 띄운다.
 *
 * 묻는 때는 사용 로그가 방문을 세는 때와 같다. 켤 때와 30분 넘게 나갔다 돌아올 때다. 답을 모르면 연다. 건너뛸 수 없는 화면이라
 * 서버가 내려간 동안 갇히면 안 되고, 오프라인에서도 앱을 쓸 수 있어야 하기 때문이다.
 */
import { focusManager } from '@tanstack/react-query'
import { create } from 'zustand'

import { admitServerCalls, holdServerCalls } from '../../server/admission'
import { fetchWaitingRoom } from '../../server/waiting-room'
import { VISIT_GAP_MS } from '../usage-log/tracker'

/** 기다리는 중에 이만큼 잇달아 모르면 연다. 망이 잠깐 끊긴 것만으로는 열지 않는다 */
const MISSES_TO_OPEN = 2

export type WaitingRoomState =
  | { waiting: false }
  | {
      waiting: true
      /** 앞에서 기다리는 기기 수 */
      ahead: number
      etaSeconds: number
    }

const OPEN: WaitingRoomState = { waiting: false }

export const useWaitingRoomStore = create<WaitingRoomState>()(() => OPEN)

let ticket: string | null = null
let pollSeconds = 0
let misses = 0
let timer: ReturnType<typeof setTimeout> | null = null
let asking = false
/** OS 가 백그라운드에서 띄운 실행이 아직 앞으로 나온 적 없다. 30분이 안 지나도 처음 나올 때 묻는다 */
let askOnFirstReturn = false

function clearTimer(): void {
  if (timer !== null) clearTimeout(timer)
  timer = null
}

function admit(): void {
  clearTimer()
  ticket = null
  misses = 0
  useWaitingRoomStore.setState(OPEN, true)
  admitServerCalls()
}

function schedule(): void {
  clearTimer()
  timer = setTimeout(() => {
    timer = null
    // 화면에 없으면 묻지 않는다. 서버가 그 번호를 대기열에서 빼고, 돌아올 때 가진 번호로 다시 묻는다.
    if (focusManager.isFocused()) void ask()
  }, pollSeconds * 1000)
}

async function ask(): Promise<void> {
  if (asking) return
  asking = true
  holdServerCalls()
  let answer
  try {
    answer = await fetchWaitingRoom(ticket)
  } finally {
    asking = false
  }
  if (answer.state === 'open') return admit()
  if (answer.state === 'wait') {
    ticket = answer.ticket
    pollSeconds = answer.pollSeconds
    misses = 0
    useWaitingRoomStore.setState({ waiting: true, ahead: answer.ahead, etaSeconds: answer.etaSeconds }, true)
    return schedule()
  }
  // 처음 물을 때 모르면 대기실 없이 연다. 기다리는 중이면 잇달아 모를 때만 연다.
  if (!useWaitingRoomStore.getState().waiting) return admit()
  misses += 1
  if (misses >= MISSES_TO_OPEN) return admit()
  schedule()
}

/**
 * 앱 · 페이지를 연 때 부른다.
 *
 * @param visible 화면에 보이게 열었는가. OS 가 백그라운드에서 띄운 실행이면 거짓이고, 그때는 처음 앞으로 나올 때 묻는다
 * @example startWaitingRoom(currentAppState() !== 'background')
 */
export function startWaitingRoom(visible: boolean): void {
  if (visible) {
    void ask()
    return
  }
  askOnFirstReturn = true
}

/**
 * 앞으로 돌아온 때 부른다. 기다리던 중이면 가진 번호로 바로 묻고, 아니면 30분 넘게 나가 있었을 때만 묻는다.
 *
 * @param awayMs 나가 있던 시간(ms)
 * @example useReturnToForeground(returnToWaitingRoom)
 */
export function returnToWaitingRoom(awayMs: number): void {
  if (useWaitingRoomStore.getState().waiting) {
    clearTimer()
    void ask()
    return
  }
  if (!askOnFirstReturn && awayMs < VISIT_GAP_MS) return
  askOnFirstReturn = false
  void ask()
}

/** 테스트 전용. 상태를 첫 값으로 되돌린다. */
export function resetWaitingRoomForTest(): void {
  clearTimer()
  ticket = null
  pollSeconds = 0
  misses = 0
  asking = false
  askOnFirstReturn = false
  useWaitingRoomStore.setState(OPEN, true)
  admitServerCalls()
}
