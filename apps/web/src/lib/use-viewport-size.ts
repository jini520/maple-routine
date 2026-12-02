'use client'

import { useSyncExternalStore } from 'react'

/** 화면의 폭 · 높이. 브라우저 창의 안쪽 크기다 */
export interface ViewportSize {
  readonly width: number
  readonly height: number
}

const SERVER_SIZE: ViewportSize = { width: 0, height: 0 }
/** 크기가 그대로면 같은 묶음을 낸다. 읽을 때마다 새 묶음이면 `useSyncExternalStore` 가 끝없이 다시 그린다 */
let lastSize: ViewportSize = SERVER_SIZE

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

function readSize(): ViewportSize {
  if (lastSize.width !== window.innerWidth || lastSize.height !== window.innerHeight) {
    lastSize = { width: window.innerWidth, height: window.innerHeight }
  }
  return lastSize
}

/**
 * 화면 크기를 읽는 훅. 창 크기를 바꾸면 다시 그린다. 화면 기준으로 뜬 창이 화면 안에 머무르게 할 때 쓴다. 구운 HTML 에서는 0 × 0 이다.
 *
 * @example const viewport = useViewportSize()
 */
export function useViewportSize(): ViewportSize {
  return useSyncExternalStore(subscribe, readSize, () => SERVER_SIZE)
}
