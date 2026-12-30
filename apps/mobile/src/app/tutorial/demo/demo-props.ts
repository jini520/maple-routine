import { useEffect, useState } from 'react'

import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'

import type { PopoverAnchorRect } from '../../../hooks/useAnchoredPopover'
import { windowRectOfTutorialAnchor } from '../../../lib/tutorial-anchor-registry'

/** 데모 화면의 부품에 주는, 아무 일도 하지 않는 함수 */
export const noop = (): undefined => undefined
export const noopAsync = async (): Promise<void> => undefined

/** 메뉴를 매달 버튼의 위치. 재기 전에는 `null` 이다 */
export function useAnchorRect(name: TutorialAnchor): PopoverAnchorRect | null {
  const [rect, setRect] = useState<PopoverAnchorRect | null>(null)
  useEffect(() => {
    let alive = true
    void windowRectOfTutorialAnchor(name).then((next) => {
      if (alive) setRect(next)
    })
    return () => {
      alive = false
    }
  }, [name])
  return rect
}
