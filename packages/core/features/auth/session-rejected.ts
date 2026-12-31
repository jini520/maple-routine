/** 우리 서버가 거절한 세션을 로그인 만료 알림으로 바꾸는 곳. 부팅이 `server/session-rejected.ts` 에 꽂는다. */
import { getAuthConfig } from '../../storage/api-key'
import { useAuthStore } from './store'

/**
 * 거절된 세션이 지금 저장된 로그인의 것이면 로그인 만료를 알린다. 다시 로그인한 뒤에 온 옛 세션의 답으로 알리면, 모달의 확인이 방금 한
 * 로그인을 지운다.
 */
export async function noticeRejectedSession(session: string): Promise<void> {
  const config = await getAuthConfig().catch(() => null)
  if (config?.login?.session === session) useAuthStore.getState().noticeApiKeyIssue('signInRequired')
}
