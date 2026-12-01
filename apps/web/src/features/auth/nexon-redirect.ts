/**
 * 웹의 넥슨 로그인. 지금 탭을 넥슨으로 옮겼다가, 돌아온 `/auth/nexon` 에서 마무리한다.
 *
 * 시작한 탭은 `redeemKey` 와 어떤 로그인인지와 시작한 주소를 `sessionStorage` 에 둔다. `sessionStorage` 는 탭마다 따로이고 그 탭이
 * 넥슨에 갔다 와도 남아서, 넥슨을 거쳐 돌아온 그 탭만 세션을 받는다. `localStorage` 에 두면 같은 사이트의 다른 탭도 그 열쇠를 읽는다.
 *
 * 세션을 받은 뒤의 일은 core 의 `finishNexonAccount` 가 앱과 한 벌로 한다.
 */
import { startNexonSignIn } from '@maple-routine/core/features/auth/nexon-login'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { useToastStore } from '@maple-routine/core/features/toast/store'

const PAIR_KEY = 'nexon-sign-in'

/** 앱이 넥슨 로그인을 시작하지 못하거나 마치지 못했을 때와 같은 말 */
const FAILED_MESSAGE = '넥슨 로그인에 실패했습니다'

/** 브라우저에서 읽고 쓰는 것. 테스트가 바꿔 끼운다 */
export interface RedirectEnv {
  readonly session: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  href(): string
  /** 탭을 다른 사이트로 옮긴다 */
  assign(url: string): void
  /** 방문 기록을 남기지 않고 주소만 바꾼다 */
  replaceUrl(url: string): void
}

function browserEnv(): RedirectEnv {
  return {
    session: window.sessionStorage,
    href: () => window.location.href,
    assign: (url) => window.location.assign(url),
    replaceUrl: (url) => window.history.replaceState(window.history.state, '', url),
  }
}

interface Pending {
  readonly redeemKey: string
  readonly fresh: boolean
  readonly returnTo: string
}

export interface NexonRedirectOptions {
  /** 로그인 창의 새 로그인이면 참. today 의 연동은 거짓이다 */
  readonly fresh: boolean
  /** 끝나거나 그만두면 돌아올 이 사이트의 주소 */
  readonly returnTo: string
}

/** 이 사이트 안의 주소만 받는다. `//다른사이트` 는 다른 사이트로 가는 주소라 막는다 */
function sitePath(path: unknown): string {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : '/'
}

function takePending(session: RedirectEnv['session']): Pending | null {
  const raw = session.getItem(PAIR_KEY)
  session.removeItem(PAIR_KEY)
  if (raw === null) return null
  try {
    const value = JSON.parse(raw) as Partial<Pending>
    if (typeof value.redeemKey !== 'string') return null
    return { redeemKey: value.redeemKey, fresh: value.fresh === true, returnTo: sitePath(value.returnTo) }
  } catch {
    return null
  }
}

/**
 * 넥슨 로그인 시작. 서버에서 짝을 받아 이 탭에 두고 탭을 넥슨으로 옮긴다. 시작하지 못하면 앱과 같은 실패 토스트를 띄우고 `false`.
 *
 * @example await startNexonRedirect({ fresh: true, returnTo: '/' })
 */
export async function startNexonRedirect(options: NexonRedirectOptions, env: RedirectEnv = browserEnv()): Promise<boolean> {
  const started = await startNexonSignIn()
  if (started === null) {
    useToastStore.getState().showError(FAILED_MESSAGE)
    return false
  }
  const pending: Pending = { redeemKey: started.redeemKey, fresh: options.fresh, returnTo: sitePath(options.returnTo) }
  env.session.setItem(PAIR_KEY, JSON.stringify(pending))
  env.assign(started.authorizeUrl)
  return true
}

/** 돌아온 주소를 읽은 결과. `finish` 만 세션을 받으러 간다 */
export type NexonReturn =
  | { readonly kind: 'finish'; readonly redeemKey: string; readonly receipt: string; readonly fresh: boolean; readonly returnTo: string }
  | { readonly kind: 'cancelled'; readonly returnTo: string }
  | { readonly kind: 'failed'; readonly returnTo: string }

/**
 * 돌아온 주소를 읽는다. 주소의 `receipt` 를 지우고, 이 탭의 짝을 꺼내 지운다.
 *
 * `receipt` 없이 `error_name` 만 오면 넥슨 화면에서 그만둔 것이다. 이 탭에 짝이 없으면(다른 탭에서 연 주소) 실패다.
 */
export function readNexonReturn(env: RedirectEnv = browserEnv()): NexonReturn {
  const url = new URL(env.href())
  const receipt = url.searchParams.get('receipt')
  const errorName = url.searchParams.get('error_name')
  env.replaceUrl(url.pathname)

  const pending = takePending(env.session)
  const returnTo = pending?.returnTo ?? '/'
  if (receipt === null || receipt === '') return { kind: errorName === null ? 'failed' : 'cancelled', returnTo }
  if (pending === null) return { kind: 'failed', returnTo }
  return { kind: 'finish', redeemKey: pending.redeemKey, receipt, fresh: pending.fresh, returnTo }
}

/**
 * `/auth/nexon` 의 마무리. 끝나면 갈 주소를 돌려준다.
 *
 * 새 로그인은 비로그인 홈으로 간다. 거기서 진입 단계대로 온보딩 창이 서거나 today 로 간다. 연동 · 실패 · 그만둠은 시작한 주소로 간다.
 * 마무리의 실패는 core 가 앱과 같은 토스트로 알린다.
 *
 * @example router.replace(await finishNexonReturn())
 */
export async function finishNexonReturn(env: RedirectEnv = browserEnv()): Promise<string> {
  const back = readNexonReturn(env)
  if (back.kind === 'cancelled') return back.returnTo
  if (back.kind === 'failed') {
    useToastStore.getState().showError(FAILED_MESSAGE)
    return back.returnTo
  }
  const signedIn = await useAuthStore.getState().finishNexonAccount(back.redeemKey, back.receipt, { fresh: back.fresh })
  return signedIn && back.fresh ? '/' : back.returnTo
}
