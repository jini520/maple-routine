/**
 * 튜토리얼의 데모 화면이 안의 부품에 알리는 값. 실제 화면에서는 비어 있다.
 *
 * 데모는 튜토리얼 층 안에 그린다. 창을 따로 띄우거나 앱 셸에 그리는 부품은 이 값이 있으면 그 자리에 그린다.
 */
import { createContext, useContext } from 'react'

import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'

export interface DemoStageValue {
  /** 데모 화면의 지금(epoch ms). 흐르지 않는다 */
  nowMs: number
  /** 목록에서 가리킬 줄의 열쇠. 같은 모양의 줄이 여럿이라 이름만으로는 고를 수 없다 */
  targets: Readonly<Partial<Record<TutorialAnchor, string>>>
  /** 시트가 이번 동작에서 처음 열리나. 참이면 아래에서 올라온다 */
  rises: boolean
}

export const DemoStage = createContext<DemoStageValue | null>(null)

/** 데모 화면 안인가 */
export function useInDemo(): boolean {
  return useContext(DemoStage) !== null
}

/** 데모 화면의 지금. 데모 밖이면 `null` */
export function useDemoNowMs(): number | null {
  return useContext(DemoStage)?.nowMs ?? null
}
