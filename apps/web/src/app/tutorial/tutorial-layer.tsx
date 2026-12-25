'use client'

import { advanceTutorial, pressTutorial, skipTutorial, type TutorialRun } from '@maple-routine/core/features/tutorial/store'
import { useTutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { useTutorialTarget, type TutorialRect, type TutorialSurface } from '@maple-routine/core/features/tutorial/use-tutorial-target'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { TutorialScene } from '../../components/organisms/TutorialScene'
import { pressedTutorialAnchor, tutorialAnchorElement } from '../../lib/tutorial-anchor'
import { useReducedMotion } from '../../lib/use-figure-steps'

/** 화면 위아래에서 이만큼은 가려진 것으로 보고 굴린다. 아래는 창 바닥의 버튼 줄과 좁은 폭의 바닥 고정 영역이다 */
const COVERED_TOP = 8
const COVERED_BOTTOM = 96

/** 가리키는 요소의 위치와 모서리 */
interface ElementRect extends TutorialRect {
  readonly radius: number
}

interface Size {
  readonly width: number
  readonly height: number
}

/** 요소를 담은 가장 가까운 스크롤 영역 */
function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    if (parent.scrollHeight > parent.clientHeight && /auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent
  }
  return null
}

function rectIn(root: HTMLElement | null, element: HTMLElement | null): ElementRect | null {
  if (root === null || element === null) return null
  const origin = root.getBoundingClientRect()
  const { left, top, width, height } = element.getBoundingClientRect()
  const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
  const clip = scrollerOf(element)?.getBoundingClientRect()
  return {
    left: left - origin.left,
    top: top - origin.top,
    width,
    height,
    radius,
    clip: clip && { top: clip.top - origin.top, bottom: clip.bottom - origin.top },
  }
}

/** 층의 크기. 스크롤 막대를 뺀 화면이고, 재기 전에는 `null` 이다 */
function useLayerSize(root: RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null)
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

/**
 * 층이 떠 있는 동안 페이지의 누름과 키를 가로채는 훅.
 *
 * 막을 누른 것이 문서까지 가면 바깥을 누르면 닫히는 메뉴가 닫혀, 가리키던 항목이 사라진다.
 */
function usePageGuard(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const layer = root.current
    const stop = (event: Event) => event.stopPropagation()
    const keepStill = (event: Event) => event.preventDefault()
    // 창이나 메뉴의 Esc 보다 먼저 받아 튜토리얼만 닫는다.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      skipTutorial()
    }
    const onClick = (event: MouseEvent) => {
      const pressed = pressedTutorialAnchor(event.target)
      if (pressed === null) return
      const wasOpen = pressed.element.getAttribute('aria-expanded') === 'true'
      // 이미 열려 있던 것을 닫으면 다음에 가리킬 곳이 사라진다.
      if (pressTutorial(pressed.name) && wasOpen) event.stopPropagation()
    }
    layer?.addEventListener('pointerdown', stop)
    layer?.addEventListener('wheel', keepStill, { passive: false })
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('click', onClick, true)
    return () => {
      layer?.removeEventListener('pointerdown', stop)
      layer?.removeEventListener('wheel', keepStill)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('click', onClick, true)
    }
  }, [root])
}

/**
 * 튜토리얼 층의 배선. 앱 `TutorialLayer` 의 웹판이고 단계 · 문구 · 배치는 core 가 정한다.
 *
 * 직접 누르는 단계는 밝힌 곳만 비우고 둘레를 막아서 페이지의 버튼이 그대로 눌린다. 설명 단계와 다음 위치를 재는 동안은 전부 막는다.
 * 창 · 팝오버보다 위, 토스트보다 아래에 선다. 가져오기처럼 누른 결과를 토스트가 알리는 단계가 있다.
 *
 * @example {run === null ? null : <TutorialLayer key={run.page} run={run} />}
 */
export function TutorialLayer({ run }: { readonly run: TutorialRun }) {
  const root = useRef<HTMLDivElement>(null)
  const size = useLayerSize(root)
  const figure = useTutorialFigure()
  const moves = !useReducedMotion()
  const [surface] = useState<TutorialSurface<ElementRect>>(() => ({
    measure: (anchor) => rectIn(root.current, tutorialAnchorElement(anchor)),
    scroll: (anchor) => {
      tutorialAnchorElement(anchor)?.scrollIntoView({ block: 'center', behavior: 'instant' })
      return true
    },
  }))
  const target = useTutorialTarget(run, surface, { top: COVERED_TOP, bottom: (size?.height ?? 0) - COVERED_BOTTOM })
  usePageGuard(root)

  const shownIndex = target?.index ?? null
  // 단계가 바뀔 때마다 키보드와 화면 읽기 도구를 말풍선으로 옮긴다.
  useLayoutEffect(() => {
    if (shownIndex !== null) root.current?.querySelector<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true })
  }, [shownIndex])

  const step = target === null ? undefined : run.steps[target.index]
  return (
    <div ref={root} data-tutorial-layer="" className="pointer-events-none fixed inset-0 z-[58] overflow-hidden">
      {/* 보던 단계에서 다시 섰을 때다. 가리킬 곳을 찾기 전에도 페이지가 눌리지 않는다. */}
      {target === null && run.index > 0 ? <div data-tutorial-blocker="" className="pointer-events-auto absolute inset-0 touch-none" /> : null}
      {target === null || size === null || step === undefined ? null : (
        <TutorialScene
          step={step}
          index={target.index}
          count={run.steps.length}
          rect={target.rect}
          screen={{ ...size, safeTop: COVERED_TOP }}
          open={step.advance === 'press' && target.index === run.index}
          figure={figure}
          moves={moves}
          onSkip={skipTutorial}
          onNext={advanceTutorial}
        />
      )}
    </div>
  )
}
