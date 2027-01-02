'use client'

import type { TutorialLayout } from '@maple-routine/core/features/tutorial/steps'

import type { FrameKind } from './frame-boot'
import { useFrame } from './use-frame'

const LAYOUTS: Readonly<Record<FrameKind, TutorialLayout>> = { phone: 'narrow', mid: 'mid', wide: 'wide' }

/**
 * 지금 폭 구간에서 튜토리얼이 가리킬 배치
 *
 * @example useTutorialPage('today', { visible: true, ready, layout: useTutorialLayout() })
 */
export function useTutorialLayout(): TutorialLayout {
  return LAYOUTS[useFrame()]
}
