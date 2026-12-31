/**
 * 주소가 App Router 의 라우트 모양에 맞는지. `[id]` 처럼 대괄호로 싼 칸은 빈 글자가 아닌 칸 하나에 맞고, 나머지 칸은 글자가 같아야 한다.
 * 끝의 `/` 는 칸이 하나 더 있는 주소라 맞지 않는다.
 *
 * @example AD_PATHS.some((route) => matchesRoute(route, pathname))
 */
export function matchesRoute(route: string, pathname: string): boolean {
  const want = route.split('/')
  const got = pathname.split('/')
  if (want.length !== got.length) return false
  return want.every((part, index) => (part.startsWith('[') && part.endsWith(']') ? got[index] !== '' : part === got[index]))
}
