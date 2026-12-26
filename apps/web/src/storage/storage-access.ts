/**
 * 브라우저가 이 사이트의 저장소를 막았는지. 모든 쿠키를 막은 브라우저는 `localStorage` 를 읽으면 던지고, 게임 데이터 사본과 기록을 두는
 * 저장소(OPFS)도 함께 막는다.
 *
 * @example isStorageBlocked()
 */
export function isStorageBlocked(): boolean {
  try {
    window.localStorage.getItem('')
    return false
  } catch {
    return true
  }
}
