/** 로그인한 채로 둔 브라우저에 남기는 `localStorage` 키. 머리 스크립트(`SIGNED_IN_BOOT_SCRIPT`)도 이 이름으로 읽는다 */
export const SIGNED_IN_MARK_KEY = 'web-signed-in'

/**
 * 로그인한 채로 둔 브라우저가 `/` 를 열면 HTML 을 그리기 전에 `/today` 로 보내는 스크립트. `app/layout.tsx` 가 `<head>` 에 그대로 굽는다.
 *
 * 셸의 주소 막기는 게임 데이터를 받고 저장된 로그인을 읽은 뒤에야 돌아서, 그 사이 구운 비로그인 홈이 보였다가 today 로 넘어간다.
 * 번들이 아니라 문자열인 것은 HTML 을 읽는 도중에 돌아야 해서다.
 */
export const SIGNED_IN_BOOT_SCRIPT = `(function () {
  try {
    if (window.location.pathname === '/' && window.localStorage.getItem('${SIGNED_IN_MARK_KEY}') === '1') {
      window.location.replace('/today');
    }
  } catch (error) {}
})();`

/** `localStorage` 와 같은 모양의 저장소. 테스트는 같은 모양의 가짜를 넣는다 */
export type MarkStorage = Pick<Storage, 'setItem' | 'removeItem'>

/**
 * 이 브라우저가 로그인한 채인지 남기는 저장소. 저장된 로그인은 브라우저 안 SQLite 와 설정에 있어 페이지를 그리기 전에 읽을 수 없다. 이
 * 표시만 `localStorage` 에 따로 두어 머리 스크립트가 HTML 을 그리기 전에 읽게 한다.
 *
 * 사생활 보호 창처럼 저장소가 던지는 브라우저에서는 남기지 않는다. 표시가 없으면 홈이 잠깐 보일 뿐이다.
 *
 * @param storage 기본은 `window.localStorage`. 부를 때마다 찾는다. 정적 HTML 을 굽는 동안에는 `window` 가 없다
 * @example signedInMarkStore().remember(true)
 */
export function signedInMarkStore(storage: () => MarkStorage = () => window.localStorage) {
  return {
    remember(signedIn: boolean): void {
      try {
        if (signedIn) storage().setItem(SIGNED_IN_MARK_KEY, '1')
        else storage().removeItem(SIGNED_IN_MARK_KEY)
      } catch {
        // 남기지 못해도 페이지는 그대로 돈다.
      }
    },
  }
}
