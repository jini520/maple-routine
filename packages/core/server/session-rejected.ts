/**
 * 서버가 거절한 로그인 세션을 알리는 곳. 듣는 함수는 부팅이 꽂는다. 이 폴더가 `features/` 를 가져오면 계층이 거꾸로 서기 때문이다.
 */

const BEARER = 'Bearer '

let reporter: ((session: string) => void) | null = null
/** 앱이 스스로 거둔 세션 */
let revoked: string | null = null

/**
 * 거절된 세션을 들을 함수를 꽂는 세터. `null` 이면 듣지 않는다.
 *
 * @example setSessionRejectedReporter(noticeRejectedSession)
 */
export function setSessionRejectedReporter(next: ((session: string) => void) | null): void {
  reporter = next
}

/** 앱이 거둘 세션을 적어 두는 함수. 로그아웃하는 사이에 돌던 요청이 받는 401 을 로그인 만료로 읽지 않게 한다 */
export function markSessionRevoked(session: string): void {
  revoked = session
}

/** 세션을 실은 요청의 답이 401 이면 그 세션을 알린다. 세션 없이 보낸 요청과 다른 상태 코드는 지나친다 */
export function reportSessionRejection(init: RequestInit, status: number): void {
  if (status !== 401) return
  const authorization = new Headers(init.headers).get('authorization')
  if (authorization === null || !authorization.startsWith(BEARER)) return
  const session = authorization.slice(BEARER.length)
  if (session !== revoked) reporter?.(session)
}
