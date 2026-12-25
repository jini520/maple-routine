import { useEffect, useState } from 'react'

import type { AnchorRect } from './placement'
import type { TutorialAnchor } from './steps'
import { loseTutorialAnchor, type TutorialRun } from './store'

const TICK_MS = 60
/** 이만큼 찾지 못하면 튜토리얼을 닫는다 */
const GIVE_UP_MS = 3_000
/** 큰 것을 가리킬 때 이만큼만 보이면 굴리지 않는다 */
const ENOUGH_HEIGHT = 80

export interface VisibleBand {
  top: number
  bottom: number
}

export interface TutorialRect extends AnchorRect {
  /** 담고 있는 스크롤 영역의 위아래 끝. 그 밖은 화면 안이어도 잘려서 보이지 않는다 */
  clip?: VisibleBand
}

/** 가리키는 곳을 재고 굴리는 플랫폼의 함수 */
export interface TutorialSurface<R extends TutorialRect> {
  /** 층에서 잰 위치. 아직 그려지지 않았으면 `null` 이다 */
  measure: (anchor: TutorialAnchor) => R | null | Promise<R | null>
  /**
   * 보이는 범위의 가운데로 바로 굴린다.
   *
   * @returns 굴릴 것이 없으면 거짓
   */
  scroll: (anchor: TutorialAnchor, visibleHeight: number) => boolean
}

export interface TutorialTarget<R extends TutorialRect> {
  /** 이 위치를 잰 동작. 다음 동작의 위치를 재는 동안은 앞 동작이 남는다 */
  index: number
  rect: R
}

function isSame(a: AnchorRect, b: AnchorRect): boolean {
  return (
    Math.abs(a.left - b.left) < 1 &&
    Math.abs(a.top - b.top) < 1 &&
    Math.abs(a.width - b.width) < 1 &&
    Math.abs(a.height - b.height) < 1
  )
}

/** 스크롤 영역 밖으로 잘린 부분을 뺀 위치. 보이는 부분이 없으면 그대로다 */
function visibleRectOf<R extends TutorialRect>(rect: R): R {
  if (rect.clip === undefined) return rect
  const top = Math.max(rect.top, rect.clip.top)
  const bottom = Math.min(rect.top + rect.height, rect.clip.bottom)
  return bottom > top ? { ...rect, top, height: bottom - top } : rect
}

/**
 * 지금 동작이 가리키는 곳의 위치. 창이 열리거나 카드가 펼쳐지는 동안은 기다렸다가 두 번 이어 같은 위치일 때 낸다.
 *
 * @param surface 렌더마다 새로 만들면 처음부터 다시 잰다
 * @param band 가리키는 곳이 보여야 하는 범위. 벗어나 있으면 한 번 굴린다. 층의 크기를 몰라 비어 있는 동안은 재지 않는다
 */
export function useTutorialTarget<R extends TutorialRect>(
  run: TutorialRun,
  surface: TutorialSurface<R>,
  band: VisibleBand,
): TutorialTarget<R> | null {
  const [target, setTarget] = useState<TutorialTarget<R> | null>(null)
  const { index } = run
  const { anchor } = run.moves[index]!

  useEffect(() => {
    if (band.bottom <= band.top) return
    let alive = true
    let last: R | null = null
    let missingMs = 0
    let scrolled = false

    async function tick(): Promise<void> {
      const rect = await surface.measure(anchor)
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
      const top = Math.max(band.top, rect.clip?.top ?? band.top)
      const bottom = Math.min(band.bottom, rect.clip?.bottom ?? band.bottom)
      const outside = rect.top < top || rect.top + Math.min(rect.height, ENOUGH_HEIGHT) > bottom
      if (outside && !scrolled) {
        scrolled = true
        if (surface.scroll(anchor, bottom - top)) {
          last = null
          return
        }
      }
      const visible = visibleRectOf(rect)
      setTarget((before) => (before?.index === index && isSame(before.rect, visible) ? before : { index, rect: visible }))
    }

    void tick()
    const timer = setInterval(() => void tick(), TICK_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [surface, anchor, index, band.top, band.bottom])

  return target
}
