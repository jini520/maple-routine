import { getAppStatePort, type AppStateName } from './ports'

/** 지금 앱 상태. */
export function currentAppState(): AppStateName {
  return getAppStatePort().current()
}

/**
 * 앱 상태가 바뀔 때마다 부르는 구독.
 *
 * @returns 구독을 끊는 함수
 */
export function onAppStateChange(listener: (next: AppStateName) => void): () => void {
  return getAppStatePort().subscribe(listener)
}
