/**
 * 서버 대기실. 서버가 바쁘면 차례가 올 때까지 앱과 웹을 막고, 그동안 우리 서버로 가는 요청을 멈춘다. `AppShell` 과 웹 셸이 이것을
 * 구독해 대기실을 띄운다.
 *
 * 묻는 때는 사용 로그가 방문을 세는 때와 같다. 켤 때와 30분 넘게 나갔다 돌아올 때다. 답을 모르면 연다. 건너뛸 수 없는 화면이라
 * 서버가 내려간 동안 갇히면 안 되기 때문이다.
 *
 * 기록과 상관없는 화면(공지 · 시세 · 계산기 · 기기 설정)에서는 묻지 않는다. 그 화면만 보고 나가는 방문까지 줄을 세우지 않으려는
 * 것이다. 그 화면에서 열었거나 돌아온 것은 기억해 두고, 다른 종류의 화면으로 옮겨 갈 때 묻는다(`askDeferredWaitingRoom`).
 *
 * 공지 알림을 눌러 열었으면 묻지 않는다. 서버 호출을 멈춘 채 공지를 보이고, 공지를 떠날 때 묻는다.
 */
import { focusManager } from '@tanstack/react-query'
import { create } from 'zustand'

import { admitServerCalls, holdServerCalls } from '../../server/admission'
import { fetchWaitingRoom } from '../../server/waiting-room'
import { currentScreenKind } from '../screen-kind/kind'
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

/** 공지 알림으로 연 공지를 보는 중인지. 그동안 우리 서버로 가는 요청을 멈추고 대기실은 띄우지 않는다 */
export const useNoticeViewStore = create<{ viewing: boolean }>()(() => ({ viewing: false }))

let ticket: string | null = null
let pollSeconds = 0
let misses = 0
let timer: ReturnType<typeof setTimeout> | null = null
let asking = false
/** OS 가 백그라운드에서 띄운 실행이 아직 앞으로 나온 적 없다. 30분이 안 지나도 처음 나올 때 묻는다 */
let askOnFirstReturn = false
/** 앱이 공지 알림으로 열렸는지 읽는 함수. 푸시가 없는 웹은 주지 않는다 */
let openedByNotice: (() => Promise<boolean>) | null = null
/** 보던 공지를 떠날 때 차례를 묻는다. 거짓이면 멈춘 호출만 보낸다 */
let askAfterNotice = false
/** 기록과 상관없는 화면에서 열었거나 돌아와 미룬 묻기가 있다 */
let askOffOtherScreen = false

function viewingNotice(): boolean {
  return useNoticeViewStore.getState().viewing
}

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
  if (viewingNotice()) {
    // 공지를 보는 동안 온 답. 띄우지도 들이지도 않고, 받은 번호를 떠날 때 쓴다.
    askAfterNotice = answer.state !== 'open'
    ticket = answer.state === 'wait' ? answer.ticket : null
    return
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

/** 앱을 연 때의 묻기. 공지 알림으로 열렸으면 묻기를 공지를 떠날 때로 미룬다. */
async function askOnOpen(): Promise<void> {
  if (openedByNotice === null) return ask()
  // 읽는 동안 나간 요청은 대기실이 멈추지 못한다.
  holdServerCalls()
  if (await openedByNotice()) startNoticeView()
  if (viewingNotice()) {
    askAfterNotice = true
    return
  }
  return ask()
}

/**
 * 앱 · 페이지를 연 때 부른다.
 *
 * @param visible 화면에 보이게 열었는가. OS 가 백그라운드에서 띄운 실행이면 거짓이고, 그때는 처음 앞으로 나올 때 묻는다
 * @param readOpenedByNotice 앱이 공지 알림으로 열렸는지 읽는 함수
 * @example startWaitingRoom(currentAppState() !== 'background')
 */
export function startWaitingRoom(visible: boolean, readOpenedByNotice?: () => Promise<boolean>): void {
  openedByNotice = readOpenedByNotice ?? null
  if (!visible) {
    askOnFirstReturn = true
    return
  }
  if (currentScreenKind() === 'other') {
    askOnFirstReturn = true
    askOffOtherScreen = true
    return
  }
  void askOnOpen()
}

/**
 * 공지 알림으로 연 공지를 보이기 직전에 부른다. 대기실을 걷고 우리 서버로 가는 요청을 멈춘다.
 *
 * @example startNoticeView()
 */
export function startNoticeView(): void {
  if (useWaitingRoomStore.getState().waiting || asking) askAfterNotice = true
  clearTimer()
  holdServerCalls()
  useWaitingRoomStore.setState(OPEN, true)
  useNoticeViewStore.setState({ viewing: true })
}

/**
 * 보던 공지를 떠났거나 공지가 설 수 없을 때 부른다. 물을 때였으면 차례를 묻고, 아니면 멈춘 요청을 보낸다. 보는 중이 아니면 아무 일도
 * 하지 않는다.
 *
 * @example endNoticeView()
 */
export function endNoticeView(): void {
  if (!viewingNotice()) return
  useNoticeViewStore.setState({ viewing: false })
  const shouldAsk = askAfterNotice
  askAfterNotice = false
  // 물은 답이 아직 오지 않았으면 그 답이 들일지를 정한다.
  if (asking) return
  if (shouldAsk) void ask()
  else admitServerCalls()
}

/**
 * 앞으로 돌아온 때 부른다. 기다리던 중이면 가진 번호로 바로 묻고, 아니면 30분 넘게 나가 있었을 때만 묻는다.
 *
 * @param awayMs 나가 있던 시간(ms)
 * @example useReturnToForeground(returnToWaitingRoom)
 */
export function returnToWaitingRoom(awayMs: number): void {
  if (viewingNotice()) {
    if (askOnFirstReturn || awayMs >= VISIT_GAP_MS) askAfterNotice = true
    askOnFirstReturn = false
    return
  }
  if (useWaitingRoomStore.getState().waiting) {
    clearTimer()
    void ask()
    return
  }
  if (currentScreenKind() === 'other') {
    if (askOnFirstReturn || awayMs >= VISIT_GAP_MS) askOffOtherScreen = true
    return
  }
  if (askOnFirstReturn) {
    askOnFirstReturn = false
    void askOnOpen()
    return
  }
  if (awayMs >= VISIT_GAP_MS) void ask()
}

/**
 * 기록과 상관없는 화면에서 미룬 묻기가 있으면 묻는다. 다른 종류의 화면으로 옮겨 갈 때 부른다. 이미 묻는 중이거나 기다리는 중이면
 * 그 묻기가 답을 정한다.
 *
 * @example subscribeScreenKind((kind) => kind !== 'other' && kind !== null && askDeferredWaitingRoom())
 */
export function askDeferredWaitingRoom(): void {
  if (!askOffOtherScreen) return
  askOffOtherScreen = false
  if (viewingNotice()) {
    askAfterNotice = true
    return
  }
  if (asking || useWaitingRoomStore.getState().waiting) return
  if (askOnFirstReturn) {
    askOnFirstReturn = false
    void askOnOpen()
    return
  }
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
  openedByNotice = null
  askAfterNotice = false
  askOffOtherScreen = false
  useWaitingRoomStore.setState(OPEN, true)
  useNoticeViewStore.setState({ viewing: false })
  admitServerCalls()
}
