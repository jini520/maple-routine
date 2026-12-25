import { useEffect, useState, type RefObject } from 'react'
import type { View } from 'react-native'

import { loseTutorialAnchor, type TutorialRun } from '@maple-routine/core/features/tutorial/store'

import { measureTutorialAnchor, scrollToTutorialAnchor, type AnchorRect } from '../../lib/tutorial-anchor-registry'

const TICK_MS = 60
/** 이만큼 찾지 못하면 튜토리얼을 닫는다 */
const GIVE_UP_MS = 3_000

export interface TutorialTarget {
  /** 이 위치를 잰 단계. 다음 단계의 위치를 재는 동안은 앞 단계가 남는다 */
  index: number
  rect: AnchorRect
}

export interface VisibleBand {
  top: number
  bottom: number
}

function isSame(a: AnchorRect, b: AnchorRect): boolean {
  return (
    Math.abs(a.left - b.left) < 1 &&
    Math.abs(a.top - b.top) < 1 &&
    Math.abs(a.width - b.width) < 1 &&
    Math.abs(a.height - b.height) < 1
  )
}

/**
 * 지금 단계가 가리키는 곳의 위치. 시트가 올라오거나 카드가 펼쳐지는 동안은 기다렸다가 두 번 이어 같은 위치일 때 낸다.
 *
 * @param root 튜토리얼 층
 * @param band 가리키는 곳이 보여야 하는 범위. 벗어나 있으면 한 번 굴린다
 */
export function useTutorialTarget(root: RefObject<View | null>, run: TutorialRun, band: VisibleBand): TutorialTarget | null {
  const [target, setTarget] = useState<TutorialTarget | null>(null)
  const { index } = run
  const { anchor } = run.steps[index]!

  useEffect(() => {
    let alive = true
    let last: AnchorRect | null = null
    let missingMs = 0
    let scrolled = false

    async function tick(): Promise<void> {
      if (root.current === null) return
      const rect = await measureTutorialAnchor(anchor, root.current)
      if (!alive) return
      if (rect === null) {
        last = null
        missingMs += TICK_MS
        if (missingMs >= GIVE_UP_MS) loseTutorialAnchor()
        return
      }
      missingMs = 0
      const steady = last !== null && isSame(last, rect)
      last = rect
      if (!steady) return
      const outside = rect.top < band.top || Math.min(rect.top + rect.height, rect.top + 80) > band.bottom
      if (outside && !scrolled) {
        scrolled = true
        if (scrollToTutorialAnchor(anchor, (band.bottom - band.top) / 2)) {
          last = null
          return
        }
      }
      setTarget((before) => (before?.index === index && isSame(before.rect, rect) ? before : { index, rect }))
    }

    const timer = setInterval(() => void tick(), TICK_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [root, anchor, index, band.top, band.bottom])

  return target
}
