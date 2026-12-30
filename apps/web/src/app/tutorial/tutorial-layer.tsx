'use client'

import { demoNowOf } from '@maple-routine/core/features/tutorial/demo/characters'
import { TUTORIAL_EXIT_ROW, type AnchorRect } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'
import { advanceTutorial, exitTutorial, pressTutorial, skipTutorialStep, type TutorialRun } from '@maple-routine/core/features/tutorial/store'
import { useTutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { useTutorialTarget, type TutorialRect, type TutorialSurface } from '@maple-routine/core/features/tutorial/use-tutorial-target'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { useModalLayer } from '../../components/organisms/ModalFrame'
import { TutorialExit, TutorialScene } from '../../components/organisms/TutorialScene'
import { useReducedMotion } from '../../lib/use-figure-steps'
import type { ViewportSize } from '../../lib/use-viewport-size'
import { demoAnchorElements, scrollerOf, seenSpanOf } from './demo/demo-anchors'
import { DemoScreen } from './demo/demo-screen'

/** 화면 위아래에서 이만큼은 가려진 것으로 보고 굴린다. 아래는 창 바닥의 버튼 줄과 좁은 폭의 바닥 고정 영역이다 */
const COVERED_TOP = TUTORIAL_EXIT_ROW + 8
const COVERED_BOTTOM = 96

/** 가리키는 요소의 위치와 모서리 */
interface ElementRect extends TutorialRect {
  readonly radius: number
  /** 가리키는 요소가 든 창 */
  readonly frame?: AnchorRect
}

function rectIn(root: HTMLElement | null, element: HTMLElement | null): ElementRect | null {
  if (root === null || element === null) return null
  const origin = root.getBoundingClientRect()
  const { left, top, width, height } = element.getBoundingClientRect()
  const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
  const scroller = scrollerOf(element)
  const seen = scroller === null ? undefined : seenSpanOf(scroller)
  const dialog = element.closest('[role=dialog]')?.getBoundingClientRect()
  return {
    left: left - origin.left,
    top: top - origin.top,
    width,
    height,
    radius,
    frame: dialog && { left: dialog.left - origin.left, top: dialog.top - origin.top, width: dialog.width, height: dialog.height },
    clip: seen && { top: seen.top - origin.top, bottom: seen.bottom - origin.top },
  }
}

/** 층의 크기. 재기 전에는 `null` 이다 */
function useLayerSize(root: RefObject<HTMLElement | null>): ViewportSize | null {
  const [size, setSize] = useState<ViewportSize | null>(null)
  useLayoutEffect(() => {
    const layer = root.current
    if (layer === null) return
    const measure = () => {
      const { width, height } = layer.getBoundingClientRect()
      setSize({ width, height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(layer)
    return () => observer.disconnect()
  }, [root])
  return size
}

/** 층 위에서 휠을 굴려도 데모 화면이 움직이지 않게 하는 훅. 움직이면 밝힌 곳이 가리키던 것에서 벗어난다 */
function useStillWheel(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const layer = root.current
    const keepStill = (event: Event) => event.preventDefault()
    layer?.addEventListener('wheel', keepStill, { passive: false })
    return () => layer?.removeEventListener('wheel', keepStill)
  }, [root])
}

/**
 * 튜토리얼 층의 배선. 앱 `TutorialLayer` 의 웹판이고 단계 · 문구 · 배치는 core 가 정한다.
 *
 * 화면 전체를 데모 화면으로 덮고, 밝힌 곳을 누르면 데모가 다음 장면이 된다. 뒤의 페이지는 보이지도 눌리지도 않는다. 창 · 팝오버보다 위, 토스트보다
 * 아래에 선다.
 *
 * @example {run === null ? null : <TutorialLayer key={run.page} run={run} />}
 */
export function TutorialLayer({ run }: { readonly run: TutorialRun }) {
  const root = useRef<HTMLDivElement>(null)
  const demo = useRef<HTMLDivElement>(null)
  const [now] = useState(() => demoNowOf(new Date()))
  const size = useLayerSize(root)
  const figure = useTutorialFigure()
  const moves = !useReducedMotion()
  const [surface] = useState<TutorialSurface<ElementRect>>(() => {
    const find = (anchor: TutorialAnchor) => (demo.current === null ? null : (demoAnchorElements(demo.current, anchor)[0] ?? null))
    return {
      measure: (anchor) => rectIn(root.current, find(anchor)),
      scroll: (anchor) => {
        find(anchor)?.scrollIntoView({ block: 'center', behavior: 'instant' })
        return true
      },
    }
  })
  const target = useTutorialTarget(run, surface, { top: COVERED_TOP, bottom: (size?.height ?? 0) - COVERED_BOTTOM })
  useModalLayer(exitTutorial, root, false)
  useStillWheel(root)

  const shownIndex = target?.index ?? null
  // 동작이 바뀔 때마다 키보드와 화면 읽기 도구를 말풍선으로 옮긴다.
  useLayoutEffect(() => {
    if (shownIndex !== null) root.current?.querySelector<HTMLElement>('[data-tutorial-bubble]')?.focus({ preventScroll: true })
  }, [shownIndex])

  const steps = [...new Set(run.moves.map(({ step }) => step))]
  const move = target === null ? undefined : run.moves[target.index]
  return (
    <div ref={root} data-tutorial-layer="" tabIndex={-1} className="fixed inset-0 z-[58] touch-none overflow-clip bg-bg outline-none">
      <DemoScreen boxRef={demo} scene={run.moves[run.index]!.scene} now={now} size={size} moves={moves} />
      {target === null || size === null || move === undefined ? (
        // 가리킬 곳을 찾기 전에는 밝힐 데가 없어 `TutorialScene` 의 바탕과 같은 색으로 모두 어둡게 둔다.
        <div className="absolute inset-0 bg-scrim/55" />
      ) : (
        <TutorialScene
          move={move}
          step={steps.indexOf(move.step)}
          count={steps.length}
          hasNext={run.moves.some(({ step, advance }) => step === move.step && advance === 'look')}
          isLast={target.index === run.moves.length - 1}
          rect={target.rect}
          screen={{ ...size, safeTop: COVERED_TOP }}
          open={target.index === run.index}
          figure={figure}
          moves={moves}
          onSkip={skipTutorialStep}
          onNext={advanceTutorial}
          onPress={pressTutorial}
        />
      )}
      <TutorialExit onExit={exitTutorial} />
    </div>
  )
}
