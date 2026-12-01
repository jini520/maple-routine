import { getBrowserPort } from './ports'

/**
 * 로그인용 인증 창. 돌아온 콜백 주소를 돌려주고, 사용자가 닫았으면 `null`.
 *
 * 거절을 삼키지 않는다. 부르는 쪽이 실패와 취소를 갈라야 한다. 웹 문서를 여는 창(`openInAppBrowser`)은 테마
 * 색을 칠해야 해서 앱의 `native/in-app-browser.ts` 에 있다.
 *
 * @param url 인증 시작 주소
 * @param redirectUrl 돌아오면 인증 창을 닫는 앱 주소
 * @example const callbackUrl = await openAuthSession(started.authorizeUrl, REDIRECT_URI)
 */
export function openAuthSession(url: string, redirectUrl: string): Promise<string | null> {
  return getBrowserPort().openAuthSession(url, redirectUrl)
}
