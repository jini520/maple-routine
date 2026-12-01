import { useSyncExternalStore } from 'react'

/** `clearLocationHash` 가 깨우는 구독자. `history.replaceState` 는 `hashchange` 를 내지 않아 따로 부른다 */
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  window.addEventListener('hashchange', listener)
  listeners.add(listener)
  return () => {
    window.removeEventListener('hashchange', listener)
    listeners.delete(listener)
  }
}

/**
 * 주소의 지금 꼬리(`#characters`). 구운 HTML 과 하이드레이션 렌더에서는 빈 문자열이라, 꼬리로 여는 창은 하이드레이션 뒤에 선다.
 *
 * @example const hash = useLocationHash()
 */
export function useLocationHash(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  )
}

/** 주소의 꼬리를 지우는 함수. 방문 기록을 더하지 않고, 꼬리를 읽는 화면을 다시 그린다 */
export function clearLocationHash(): void {
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  for (const listener of listeners) listener()
}
