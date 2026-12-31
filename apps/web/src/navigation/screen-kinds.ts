/**
 * 웹 주소마다의 화면 종류. 서버에서 받는 때가 종류마다 다르다(`core/features/screen-kind/kind.ts`).
 *
 * 페이지를 더하면 여기에 종류를 적는다. 빠뜨리면 루트의 `__tests__/web-routes.test.ts` 가 실패한다. 앱 경로 표의 같은 주소와 종류가 같은지도 거기서 본다. 표에 없는 주소는 종류가 없다.
 *
 * 비로그인 홈(`/`)과 넥슨 로그인에서 돌아오는 주소는 이 구분 밖(`entry`)이다. 웹의 `/settings/app` 은 캐릭터 · 계정 · MVP 등급 창까지
 * 그 페이지에서 열어 기록을 적는 화면이고, `/settings` 는 메뉴만 있다. 공지 · 개발 노트 · 자주 묻는 질문은 읽기만 하는 페이지라 글 주소도
 * `other` 이고, 글 주소는 라우트 모양(`[id]`)으로 적는다.
 */
import type { ScreenKind } from '@maple-routine/core/features/screen-kind/kind'

import { POST_LIST_PATHS, POST_ROUTES } from './post-paths'
import { matchesRoute } from './route-pattern'

export const SCREEN_KINDS: ReadonlyMap<string, ScreenKind> = new Map<string, ScreenKind>([
  ['/', 'entry'],
  ['/auth/nexon', 'entry'],
  ['/appointments', 'record'],
  ['/boss', 'record'],
  ['/boss/manage', 'record'],
  ['/cashbook', 'record'],
  ['/cashbook/trades', 'record'],
  ['/content', 'record'],
  ['/inventory', 'record'],
  ['/profit', 'record'],
  ['/settings/app', 'record'],
  ['/stats', 'view'],
  ['/today', 'view'],
  ['/settings', 'other'],
  ['/utility', 'other'],
  ['/utility/boss-profit-calculator', 'other'],
  ['/utility/item-split', 'other'],
  ['/utility/maspi', 'other'],
  ...[...POST_LIST_PATHS, ...POST_ROUTES].map((path): [string, ScreenKind] => [path, 'other']),
])

/**
 * 주소의 화면 종류. 끝의 `/` 는 떼고 본다. 표에 없는 주소는 `null` 이다.
 *
 * @example setScreenKind(screenKindOfPath(pathname))
 */
export function screenKindOfPath(pathname: string): ScreenKind | null {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return SCREEN_KINDS.get(path) ?? [...SCREEN_KINDS].find(([route]) => matchesRoute(route, path))?.[1] ?? null
}
