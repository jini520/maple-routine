'use client'

import { createContext, useContext, useSyncExternalStore } from 'react'

import type { FrameKind } from './frame-boot'

/**
 * 장면마다 폭 구간을 주는 자리. 화면 캔버스는 한 문서에 여러 폭을 그려 `<html data-frame>` 하나로는 장면의 구간을 알 수 없다.
 *
 * @example <FrameScope value="phone">{scene}</FrameScope>
 */
const FrameContext = createContext<FrameKind | null>(null)
export const FrameScope = FrameContext.Provider

function subscribe(listener: () => void): () => void {
  const observer = new MutationObserver(listener)
  observer.observe(document.documentElement, { attributeFilter: ['data-frame'] })
  return () => observer.disconnect()
}

/** `<html data-frame>` 에 걸린 지금 구간. 부팅 스크립트가 걸기 전이면 넓음 */
export function readFrame(): FrameKind {
  const frame = document.documentElement.dataset.frame
  return frame === 'phone' || frame === 'mid' ? frame : 'wide'
}

/**
 * 지금 폭 구간을 읽는 훅. 배치만 바뀌면 CSS 의 `phone:` · `mid:` 변형으로 충분하고, 구간에 따라 그리는 것 자체가 바뀔 때 쓴다.
 * 구운 HTML 과 하이드레이션 렌더에서는 넓음이다.
 *
 * @example const page = useFrame() === 'phone'
 */
export function useFrame(): FrameKind {
  const scoped = useContext(FrameContext)
  const live = useSyncExternalStore(subscribe, readFrame, () => 'wide' as const)
  return scoped ?? live
}
