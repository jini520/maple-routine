/**
 * 웹 주소마다 누가 열 수 있는지와, 열 수 없을 때 보낼 곳.
 *
 * 로그인해야 쓰는 주소는 상단 바의 자물쇠 묶음(스케줄러 · 수입·지출)과 today, 설정(`/settings/app`)이다. 모두 기기에 쌓인 기록이나
 * 로그인한 계정을 본다. 유틸리티와 더보기(`/settings`)는 로그인 없이 연다.
 */
import type { EntryStage } from '@maple-routine/core/features/app-entry/stage'

import { WEB_MENU } from './menu'

/** 넥슨 로그인에서 돌아오는 주소. 서버의 `WEB_RETURN_URL` 과 같아야 한다 */
export const NEXON_RETURN_PATH = '/auth/nexon'

/** `unknown` 은 저장된 로그인을 아직 읽지 않은 때다. `onboarding` 은 캐릭터 설정이나 MVP 등급을 마치지 않은 로그인이다 */
export type WebAccess = 'unknown' | 'signedOut' | 'onboarding' | 'ready'

/** 보낼 곳. `openSignIn` 이면 간 페이지 위에 로그인 창을 연다 */
export interface RouteRedirect {
  readonly to: string
  readonly openSignIn: boolean
}

function within(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`)
}

const SIGN_IN_PATHS: readonly string[] = [
  '/today',
  '/settings/app',
  ...WEB_MENU.filter((group) => group.locked).flatMap((group) => [group.path, ...group.subs.map((one) => one.path)]),
]

/** 로그인해야 여는 주소인가. `/profitable` 이 `/profit` 에 걸리지 않게 마디 단위로 본다 */
export function requiresSignIn(pathname: string): boolean {
  return SIGN_IN_PATHS.some((path) => within(pathname, path))
}

/**
 * 저장된 로그인을 읽었는지와 진입 단계로 정하는 접근.
 *
 * @param restored 인증과 진입 단계를 저장소에서 읽었는가
 */
export function webAccessOf(restored: boolean, stage: EntryStage): WebAccess {
  if (!restored) return 'unknown'
  if (stage === 'signIn') return 'signedOut'
  return stage === 'ready' ? 'ready' : 'onboarding'
}

/**
 * 이 주소를 이 접근으로 열었을 때 보낼 곳. 머물면 `null`.
 *
 * 로그인한 사람의 `/` 는 today 로 간다. `/` 는 HTML 로 구운 공개 페이지라 로그인했는지는 브라우저에서만 안다. 온보딩 중에는 온보딩 창이
 * 서는 `/` 에 둔다.
 */
export function guardRoute(pathname: string, access: WebAccess): RouteRedirect | null {
  if (access === 'unknown' || within(pathname, NEXON_RETURN_PATH)) return null
  if (access === 'ready') return pathname === '/' ? { to: '/today', openSignIn: false } : null
  if (access === 'onboarding') return pathname === '/' ? null : { to: '/', openSignIn: false }
  return requiresSignIn(pathname) ? { to: '/', openSignIn: true } : null
}
