'use client'

import { createContext, useContext } from 'react'

import type { ViewportSize } from './use-viewport-size'

/** 튜토리얼의 데모 화면이 안의 부품에 알리는 값 */
export interface DemoStageValue {
  /** 데모 화면의 지금(epoch ms). 흐르지 않는다 */
  readonly nowMs: number
  /** 데모 화면의 크기. 재기 전에는 `null` 이다 */
  readonly size: ViewportSize | null
}

/**
 * 튜토리얼의 데모 화면임을 알리는 문맥. 실제 화면에서는 `null` 이다.
 *
 * 데모는 실제 화면이 쓰는 부품을 그대로 그린다. 창 · 메뉴처럼 문서 전체에 일을 거는 부품(스크롤 잠금 · Esc · 초점 옮기기 · 바깥 누르기)은 이
 * 값이 있으면 그 일을 하지 않는다. 하면 뒤에 있는 실제 페이지와 튜토리얼 층의 초점이 바뀐다.
 */
export const DemoStage = createContext<DemoStageValue | null>(null)

/** 데모 화면 안인가 */
export function useInDemo(): boolean {
  return useContext(DemoStage) !== null
}

/** 데모 화면의 크기. 바뀔 때마다 새 값이라, 연 채로 그린 메뉴의 위치를 다시 잴 때를 안다. 데모 밖이면 `null` */
export function useDemoSize(): ViewportSize | null {
  return useContext(DemoStage)?.size ?? null
}

/** 데모 화면의 지금. 데모 밖이면 `null` */
export function useDemoNowMs(): number | null {
  return useContext(DemoStage)?.nowMs ?? null
}
