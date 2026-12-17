/**
 * iOS 가장자리 스와이프로 닫히기 시작한 층 화면을 드는 모듈 수준 스토어와, 그동안 바가 그릴 페이지를 고르는 함수.
 *
 * 스와이프는 네이티브가 먼저 화면을 빼고, 손을 뗀 뒤 화면이 다 빠지고 나서야 JS 에 알린다(`onDismissed`). 그때까지 그 층은
 * react-navigation 상태의 맨 위에 남는다. 상태만 보는 바는 화면 전환이 끝난 뒤에야 바뀐다. 그래서 네이티브가 닫기 시작했다고
 * 알리는 순간(`transitionStart` 의 `closing`)을 여기 적고, 바는 그 층이 아직 맨 위이면 그 아래 층의 페이지를 그린다.
 *
 * 지금 페이지(`current-page.ts`)는 여기를 보지 않는다. 페이지를 떠나는 것은 층이 실제로 빠질 때다.
 */
import { useSyncExternalStore } from 'react'

import { pageFromLayerState } from './page-from-layer-state'
import type { TabRouteName } from './routes'

let closingKey: string | null = null
const listeners = new Set<() => void>()

function setClosingKey(next: string | null): void {
  if (next === closingKey) return
  closingKey = next
  for (const listener of listeners) listener()
}

/**
 * 층 화면이 전환을 시작했다는 알림. 닫히기 시작한 층은 포커스일 때만 적는다.
 *
 * 포커스는 그 층이 층 스택의 맨 위이고 `Main` 이 루트 스택의 맨 위라는 뜻이다. ← 로 뺀 층은 상태에서 먼저 빠져 포커스가 아니다.
 * 하위 페이지가 위에 쌓일 때 아래 층이 받는 `closing` 도 루트 스택의 맨 위가 하위 페이지라 포커스가 아니다. 그것까지 적으면
 * 하위 페이지를 열 때마다 바가 그룹 행으로 바뀐다. 그 층이 다시 나타나기 시작하면 지운다.
 *
 * @param routeKey 층 화면의 라우트 키
 * @param closing 닫히기 시작했는가
 * @param focused 그 층 화면이 포커스인가(`navigation.isFocused()`)
 */
export function layerTransitionStarted(routeKey: string, closing: boolean, focused: boolean): void {
  if (closing && focused) setClosingKey(routeKey)
  else if (!closing && closingKey === routeKey) setClosingKey(null)
}

/** 스와이프를 취소했다는 알림. 그 층은 그대로 맨 위에 남는다. */
export function layerGestureCancelled(routeKey: string): void {
  if (closingKey === routeKey) setClosingKey(null)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getClosingKey(): string | null {
  return closingKey
}

/** 스와이프로 닫히기 시작한 층의 라우트 키. 없으면 null. */
export function useClosingLayerKey(): string | null {
  return useSyncExternalStore(subscribe, getClosingKey, getClosingKey)
}

/** 층 스택 상태 가운데 바가 그릴 페이지를 고르는 데 쓰는 부분. */
export interface LayerStateLike {
  readonly index?: number
  readonly routes: readonly { readonly key: string; readonly name: string }[]
}

/**
 * 바가 그릴 페이지와 ← 가 돌아갈 페이지. 맨 위 층이 스와이프로 닫히는 중이면 한 단 아래를 맨 위로 본다.
 *
 * 닫히는 층이 맨 위가 아니면(이미 상태에서 빠졌으면) 상태 그대로다. 라우트 키는 쌓을 때마다 새로 생겨서 빠진 층의 키가
 * 다시 맨 위에 서지 않는다.
 *
 * @param closingLayerKey 스와이프로 닫히기 시작한 층의 라우트 키(`useClosingLayerKey`)
 */
export function barPagesOf(
  state: LayerStateLike,
  closingLayerKey: string | null,
): { page: TabRouteName; pageBelow: TabRouteName | null } {
  const index = state.index ?? state.routes.length - 1
  const top = index > 0 && state.routes[index]?.key === closingLayerKey ? index - 1 : index
  return {
    page: pageFromLayerState({ index: top, routes: state.routes }),
    pageBelow: top > 0 ? pageFromLayerState({ index: top - 1, routes: state.routes }) : null,
  }
}

/** 테스트 전용. 모듈 수준 상태라 테스트끼리 오염된다. `beforeEach` 에서 부른다. */
export function resetLayerSwipeForTests(): void {
  closingKey = null
  listeners.clear()
}
