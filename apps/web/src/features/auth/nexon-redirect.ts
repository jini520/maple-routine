/**
 * 웹의 넥슨 로그인. 지금 탭을 넥슨으로 옮겼다가, 돌아온 `/auth/nexon` 에서 마무리한다.
 *
 * 시작한 탭은 `redeemKey` 와 어떤 로그인인지와 시작한 주소를 그 탭에만 둔다(`storage/nexon-sign-in.ts`). 넥슨을 거쳐 돌아온 그 탭만
 * 세션을 받게 하려는 것이다.
 *
 * 세션을 받은 뒤의 일은 core 의 `finishNexonAccount` 가 앱과 한 벌로 한다.
 */
import { startNexonSignIn } from '@maple-routine/core/features/auth/nexon-login'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { linkedMapleIdToOpen } from '@maple-routine/core/features/character-manage/open-after-link'
import { useToastStore } from '@maple-routine/core/features/toast/store'

import { SETTINGS_HREF } from '../../navigation/settings-links'
import { useCharacterManageOpenStore } from '../character-manage/open-request'
import { nexonPendingStore, type NexonPendingStore } from '../../storage/nexon-sign-in'

/** 앱이 넥슨 로그인을 시작하지 못하거나 마치지 못했을 때와 같은 말 */
const FAILED_MESSAGE = '넥슨 로그인에 실패했습니다'

/** 브라우저에서 읽고 쓰는 것. 테스트가 바꿔 끼운다 */
export interface RedirectEnv {
  readonly pending: NexonPendingStore
  href(): string
  /** 탭을 다른 사이트로 옮긴다 */
  assign(url: string): void
  /** 방문 기록을 남기지 않고 주소만 바꾼다 */
  replaceUrl(url: string): void
}

function browserEnv(): RedirectEnv {
  return {
    pending: nexonPendingStore(),
    href: () => window.location.href,
    assign: (url) => window.location.assign(url),
    replaceUrl: (url) => window.history.replaceState(window.history.state, '', url),
  }
}

export interface NexonRedirectOptions {
  /** 로그인 창의 새 로그인이면 참. 계정 관리의 넥슨 연동은 거짓이다 */
  readonly fresh: boolean
  /** 끝나거나 그만두면 돌아올 이 사이트의 주소 */
  readonly returnTo: string
}

/** 이 사이트 안의 주소만 받는다. `//다른사이트` 는 다른 사이트로 가는 주소라 막는다 */
function sitePath(path: unknown): string {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : '/'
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
  env.pending.save({ redeemKey: started.redeemKey, fresh: options.fresh, returnTo: sitePath(options.returnTo) })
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

  const pending = env.pending.take()
  const returnTo = sitePath(pending?.returnTo)
  if (receipt === null || receipt === '') return { kind: errorName === null ? 'failed' : 'cancelled', returnTo }
  if (pending === null) return { kind: 'failed', returnTo }
  return { kind: 'finish', redeemKey: pending.redeemKey, receipt, fresh: pending.fresh, returnTo }
}

/**
 * 로그인 창의 새 로그인이 receipt 를 들고 돌아왔는가. 짝과 주소를 그대로 둔다. 돌아온 페이지가 마무리하기 전부터 로그인 뒤 기록 받기
 * 창을 세울지 정한다. 그 창은 기록을 받으러 가는 새 로그인에만 맞는 말이라, 연동과 그만둠에는 세우지 않는다.
 *
 * @example const fresh = isFreshSignInReturn()
 */
export function isFreshSignInReturn(env: RedirectEnv = browserEnv()): boolean {
  const receipt = new URL(env.href()).searchParams.get('receipt')
  return receipt !== null && receipt !== '' && env.pending.peek()?.fresh === true
}

/**
 * `/auth/nexon` 의 마무리. 끝나면 갈 주소를 돌려준다.
 *
 * 새 로그인은 비로그인 홈으로 간다. 거기서 진입 단계대로 온보딩 창이 서거나 today 로 간다. 연동 · 실패 · 그만둠은 시작한 주소로 간다.
 * 연동한 계정에 추적 캐릭터가 없으면 그 메이플 ID 를 고른 캐릭터 관리 창을 맡기고 설정으로 간다.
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
  if (signedIn && back.fresh) return '/'
  if (signedIn) {
    const mapleId = await linkedMapleIdToOpen()
    if (mapleId !== null) {
      useCharacterManageOpenStore.getState().open(mapleId)
      return SETTINGS_HREF
    }
  }
  return back.returnTo
}
