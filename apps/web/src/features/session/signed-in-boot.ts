import type { WebAccess } from '../../navigation/access'
import { signedInMarkStore } from '../../storage/signed-in-mark'

export { SIGNED_IN_BOOT_SCRIPT } from '../../storage/signed-in-mark'

/**
 * 복원한 접근을 브라우저에 남기는 곳. 열림(`ready`)이면 남기고 비로그인 · 온보딩이면 지운다. 온보딩은 `/` 위에 창이 서서 남기면
 * `/` 와 `/today` 사이를 오간다. 모름(`unknown`)이면 손대지 않는다.
 *
 * @param access 셸이 읽은 접근
 */
export function rememberWebAccess(access: WebAccess, store = signedInMarkStore()): void {
  if (access === 'unknown') return
  store.remember(access === 'ready')
}
