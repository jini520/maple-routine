/**
 * 로그인 화면의 로그인 뒤 받기를 마칠 때까지 띄우는 진행 모달의 상태. 로그인(`features/auth`)과 받기(`sign-in-pull.ts`)가 알리고,
 * 앱 `SignInPullLock` 과 웹 `SignInPullWindow` 가 그린다.
 *
 * 줄은 로그인 확인과 받기 둘이다. 새로 로그인한 기기는 앱을 여는 데 쓰는 것과 이번 주의 기록만 받아, 한 번의 응답에 들어 건수와 막대를
 * 보일 시간이 없다.
 *
 * @see docs/foundation/server-sync.md `로그인 뒤 받기`
 */
import { create } from 'zustand'

export interface SignInPullState {
  /** `idle` 이면 그리지 않는다. `login` 은 첫 줄을 확인하는 중, `failed` 는 받다가 멈춰 사용자를 기다리는 중이다 */
  phase: 'idle' | 'login' | 'pulling' | 'failed'
  /** 첫 줄의 로그인 */
  method: 'nexon' | 'key'
}

const IDLE: SignInPullState = { phase: 'idle', method: 'nexon' }

export const useSignInPullStore = create<SignInPullState>()(() => IDLE)

/** 받다가 멈춘 뒤 사용자의 고름을 기다리는 쪽. 고를 때 한 번 부르고 비운다. */
let decide: ((choice: 'retry' | 'close') => void) | null = null

/**
 * 모달을 띄운다. 넥슨 로그인은 넥슨에서 돌아와 세션을 받기 시작할 때 첫 줄을 확인하는 중으로, API 키 로그인은 받기를 시작할 때
 * 첫 줄을 다 된 채로 띄운다. 이미 로그인한 채 받으면(`signedIn`, 휴대폰의 처음 올리기를 기다린 웹) 넥슨 로그인도 첫 줄을 다 된
 * 채로 띄운다.
 *
 * @example beginSignInPull('key')
 */
export function beginSignInPull(method: 'nexon' | 'key', options?: { signedIn?: boolean }): void {
  decide = null
  const confirming = method === 'nexon' && options?.signedIn !== true
  useSignInPullStore.setState({ ...IDLE, method, phase: confirming ? 'login' : 'pulling' })
}

/** 모달을 내린다. 로그인이 끝나 앱을 열었거나, 로그인이 실패하거나 취소됐다. */
export function endSignInPull(): void {
  decide?.('close')
  decide = null
  useSignInPullStore.setState(IDLE)
}

/** 받기가 모달에 알리는 곳. 띄우지 않은 동안(로그인 화면 밖의 받기)에는 그리지 않는다. */
export interface SignInPullReporter {
  /** 받기를 시작한다. 첫 줄을 다 된 채로 둔다 */
  pulling(): void
  /** 받다가 멈췄다. 사용자가 고를 때까지 기다린다 */
  failed(): Promise<'retry' | 'close'>
}

export const signInPullReporter: SignInPullReporter = {
  pulling() {
    if (useSignInPullStore.getState().phase === 'idle') return
    useSignInPullStore.setState({ phase: 'pulling' })
  },
  failed() {
    if (useSignInPullStore.getState().phase === 'idle') return Promise.resolve('close')
    useSignInPullStore.setState({ phase: 'failed' })
    return new Promise((resolve) => {
      decide = resolve
    })
  },
}

/** 실패 패널의 `다시 시도`. 받기가 적은 번호에서 이어 받는다. */
export function retrySignInPull(): void {
  const resolve = decide
  decide = null
  resolve?.('retry')
}

/** 실패 패널의 X. 받기를 그만두고 앱을 연다. 남은 기록은 평소의 동기화가 받는다. */
export function closeSignInPull(): void {
  const resolve = decide
  decide = null
  resolve?.('close')
}

export interface SignInPullRow {
  label: string
  status: 'wait' | 'run' | 'done'
}

/**
 * 모달의 두 줄. 첫 줄은 로그인 확인이고 둘째 줄은 받기다. 다 받으면 모달이 내려가 둘째 줄이 다 된 모양은 없다.
 *
 * @example signInPullRowsOf(state).map((row) => <StepRow key={row.label} label={row.label} state={row.status} />)
 */
export function signInPullRowsOf(state: SignInPullState): SignInPullRow[] {
  const confirming = state.phase === 'login'
  return [
    { label: state.method === 'nexon' ? '넥슨 로그인 확인' : 'API 키 확인', status: confirming ? 'run' : 'done' },
    { label: '설정 · 캐릭터 · 스케줄', status: confirming ? 'wait' : 'run' },
  ]
}
