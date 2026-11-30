/**
 * 층 스택이 지금 보여 주는 탭 페이지를 드는 모듈 수준 스토어.
 *
 * 하위 페이지가 루트 스택에 쌓여도 이 값은 그대로다. 하위 페이지는 그 아래 페이지에서 한 걸음 들어간 것이라 아래
 * 페이지를 떠난 것이 아니기 때문이다. 페이지를 떠났는지는 이 값이 다른 페이지로 바뀌었는지로 가른다.
 *
 * 저장하지 않는다. 앱을 다시 켜면 today 에서 시작한다.
 */
import { INITIAL_TAB_ROUTE, type TabRouteName } from './routes'

let currentPage: TabRouteName = INITIAL_TAB_ROUTE
const listeners = new Set<() => void>()

export function getCurrentPage(): TabRouteName {
  return currentPage
}

/** 같은 페이지면 알리지 않는 쓰기. 층 스택이 다시 그릴 때마다 부르므로 바뀐 것이 없으면 조용해야 한다. */
export function setCurrentPage(next: TabRouteName): void {
  if (next === currentPage) return
  currentPage = next
  for (const listener of listeners) listener()
}

export function subscribeCurrentPage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 테스트 전용. 모듈 수준 상태라 테스트끼리 오염된다. `beforeEach` 에서 부른다. */
export function resetCurrentPageForTests(): void {
  currentPage = INITIAL_TAB_ROUTE
  listeners.clear()
}
