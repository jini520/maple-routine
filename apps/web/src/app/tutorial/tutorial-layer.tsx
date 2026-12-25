'use client'

import { placeTutorial, type AnchorRect, type TutorialPlacement } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialStep } from '@maple-routine/core/features/tutorial/steps'
import { advanceTutorial, pressTutorial, skipTutorial, type TutorialRun } from '@maple-routine/core/features/tutorial/store'
import { useTutorialFigure, type TutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { useTutorialTarget, type TutorialRect, type TutorialSurface } from '@maple-routine/core/features/tutorial/use-tutorial-target'
import { useTypedText } from '@maple-routine/core/features/tutorial/use-typed-text'
import { POINTING_HAND } from '@maple-routine/tokens/icon-paths'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'

import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../../components/molecules/RepresentativeFigure'
import { pressedTutorialAnchor, tutorialAnchorElement } from '../../lib/tutorial-anchor'
import { useReducedMotion } from '../../lib/use-figure-steps'

/** 밝힌 곳이 버튼보다 큰 몫 */
const HOLE_PAD = 5
const MIN_RADIUS = 14
/** 화면 위아래에서 이만큼은 가려진 것으로 보고 굴린다. 아래는 창 바닥의 버튼 줄과 좁은 폭의 바닥 고정 영역이다 */
const COVERED_TOP = 8
const COVERED_BOTTOM = 96

const FIGURE_SCALE = 0.95
const FINGER_SIZE = 46
const FINGER_TIP = { x: POINTING_HAND.tip.x * FINGER_SIZE, y: POINTING_HAND.tip.y * FINGER_SIZE }

const GLIDE = 'transition-[left,top,width,height] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]'

/** 가리키는 요소의 위치와 모서리 */
interface ElementRect extends TutorialRect {
  readonly radius: number
}

interface Hole extends AnchorRect {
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

function holeOf(rect: ElementRect): Hole {
  const width = rect.width + HOLE_PAD * 2
  const height = rect.height + HOLE_PAD * 2
  const radius = Math.min(Math.max(MIN_RADIUS, rect.radius + HOLE_PAD), width / 2, height / 2)
  return { left: rect.left - HOLE_PAD, top: rect.top - HOLE_PAD, width, height, radius }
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

/** 밝힌 곳만 비우고 화면을 덮는 어두운 바탕과 둘레의 빛 */
function Light({ hole, glide, moves }: { readonly hole: Hole; readonly glide: string; readonly moves: boolean }) {
  const { radius, ...box } = hole
  return (
    <>
      <div
        className={`absolute ${glide}`}
        style={{ ...box, borderRadius: radius, boxShadow: '0 0 0 100vmax color-mix(in srgb, var(--color-scrim) 55%, transparent)' }}
      />
      <div className={`absolute ${glide}`} style={{ ...box, borderRadius: radius }}>
        <div
          className={`absolute inset-0 rounded-[inherit] shadow-[0_0_18px_5px_color-mix(in_srgb,var(--color-accent)_70%,transparent)] ${moves ? 'animate-tutorial-glow' : ''}`}
        />
      </div>
    </>
  )
}

/** 페이지가 눌리지 않게 덮는 막. `hole` 을 주면 그곳만 비운다 */
function Blockers({ hole }: { readonly hole: AnchorRect | null }) {
  const pieces: readonly CSSProperties[] =
    hole === null
      ? [{ left: 0, right: 0, top: 0, bottom: 0 }]
      : [
          { left: 0, right: 0, top: 0, height: Math.max(0, hole.top) },
          { left: 0, right: 0, top: hole.top + hole.height, bottom: 0 },
          { left: 0, top: hole.top, width: Math.max(0, hole.left), height: hole.height },
          { left: hole.left + hole.width, right: 0, top: hole.top, height: hole.height },
        ]
  return pieces.map((style, index) => (
    <div key={index} data-tutorial-blocker="" className="pointer-events-auto absolute touch-none" style={style} />
  ))
}

function Finger({ rect, glide, moves }: { readonly rect: AnchorRect; readonly glide: string; readonly moves: boolean }) {
  return (
    <div aria-hidden="true" className={`absolute size-0 ${glide}`} style={{ left: rect.left + rect.width / 2, top: rect.top + rect.height / 2 }}>
      {moves ? <div className="absolute -top-[22px] -left-[22px] size-11 animate-tutorial-ripple rounded-full bg-accent" /> : null}
      <div
        className={`absolute ${moves ? 'animate-tutorial-press' : ''}`}
        style={{ left: -FINGER_TIP.x, top: -FINGER_TIP.y, transformOrigin: `${FINGER_TIP.x}px ${FINGER_TIP.y}px` }}
      >
        <svg
          width={FINGER_SIZE}
          height={FINGER_SIZE}
          viewBox={POINTING_HAND.viewBox}
          strokeWidth={1.1}
          className="block overflow-visible stroke-[#1c1917] drop-shadow-[0_3px_5px_rgba(0,0,0,0.35)]"
        >
          <path d={POINTING_HAND.outline} strokeLinejoin="round" className="fill-white" />
          <path d={POINTING_HAND.knuckles} strokeLinecap="round" fill="none" />
        </svg>
      </div>
    </div>
  )
}

/** 발끝을 `feet` 에 두고 선 대표 캐릭터 */
function Standing({
  figure,
  feet,
  flip,
  glide,
  moves,
}: {
  readonly figure: TutorialFigure
  readonly feet: TutorialPlacement['figure']
  readonly flip: boolean
  readonly glide: string
  readonly moves: boolean
}) {
  return (
    <div className={`absolute size-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.28)] ${glide}`} style={feet}>
      <div className={`absolute bottom-0 ${moves ? 'animate-tutorial-bob' : ''}`} style={{ left: -FIGURE_WIDTH / 2 }}>
        <div className="origin-bottom" style={{ transform: `scale(${flip ? -FIGURE_SCALE : FIGURE_SCALE}, ${FIGURE_SCALE})` }}>
          <RepresentativeFigure name={figure.name} imageUrl={figure.imageUrl} unavailable={false} motion={figure.motion} />
        </div>
      </div>
    </div>
  )
}

/** 한 글자씩 찍히는 설명. 아직 안 찍힌 글도 투명하게 두어 말풍선의 크기와 줄바꿈이 처음부터 그대로다 */
function TypedText({ text, types }: { readonly text: string; readonly types: boolean }) {
  const typed = useTypedText(text, types)
  return (
    <p className="text-sm break-keep text-text">
      {typed}
      <span className="opacity-0">{text.slice(typed.length)}</span>
    </p>
  )
}

/** 말풍선 옆면의 꼬리. 캐릭터를 가리킨다 */
function SideCaret({ flip }: { readonly flip: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={8}
      height={14}
      viewBox="0 0 8 14"
      className={`absolute top-[26px] fill-popover ${flip ? '-right-[7px] -scale-x-100' : '-left-[7px]'}`}
    >
      <path d="M8 0 L1.3 5.6 Q-0.3 7 1.3 8.4 L8 14 Z" />
    </svg>
  )
}

function BubbleContent({ step, index, count, types }: { readonly step: TutorialStep; readonly index: number; readonly count: number; readonly types: boolean }) {
  return (
    <>
      <div className="flex items-start gap-2">
        <h2 className="min-w-0 flex-1 text-sm font-bold break-keep text-text">{step.title}</h2>
        <button type="button" onClick={skipTutorial} className="shrink-0 pt-0.5 text-xs font-bold text-text-muted hover:text-text">
          건너뛰기
        </button>
      </div>
      <TypedText key={index} text={step.webText ?? step.text} types={types} />
      {count > 1 || step.advance === 'next' ? (
        <div className="mt-1 flex min-h-4 items-center gap-3">
          <div aria-hidden="true" className="flex flex-1 gap-1">
            {count > 1
              ? Array.from({ length: count }, (_, each) => (
                  <span key={each} className={`h-1 flex-1 rounded-full ${each <= index ? 'bg-accent' : 'bg-control-track'}`} />
                ))
              : null}
          </div>
          {step.advance === 'next' ? (
            <button type="button" onClick={advanceTutorial} className="-m-2 p-2 text-xs font-bold text-accent-ink">
              {index === count - 1 ? '확인' : '다음'}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

/**
 * 화면을 어둡게 하고 가리킬 곳만 밝힌 뒤 대표 캐릭터가 그 옆에서 말하는 층. 앱 `TutorialLayer` 의 웹판이고 단계 · 문구 · 배치는 core 가 정한다.
 *
 * 직접 누르는 단계는 밝힌 곳만 비우고 둘레를 막아서 페이지의 버튼이 그대로 눌린다. 설명 단계와 다음 위치를 재는 동안은 전부 막는다.
 * 창 · 팝오버보다 위, 토스트보다 아래에 선다. 가져오기처럼 누른 결과를 토스트가 알리는 단계가 있다.
 *
 * @example {run === null ? null : <TutorialLayer key={run.page} run={run} />}
 */
export function TutorialLayer({ run }: { readonly run: TutorialRun }) {
  const root = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const size = useLayerSize(root)
  const figure = useTutorialFigure()
  const moves = !useReducedMotion()
  const [bubbleHeight, setBubbleHeight] = useState<number | null>(null)
  /** 처음 자리를 잡은 뒤에만 미끄러진다. 먼저 걸면 말풍선이 엉뚱한 곳에서 미끄러져 들어온다 */
  const [placed, setPlaced] = useState(false)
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
  useLayoutEffect(() => {
    if (shownIndex === null || bubble.current === null) return
    setBubbleHeight(bubble.current.offsetHeight)
    // 단계가 바뀔 때마다 키보드와 화면 읽기 도구를 말풍선으로 옮긴다.
    bubble.current.focus({ preventScroll: true })
    const frame = requestAnimationFrame(() => setPlaced(true))
    return () => cancelAnimationFrame(frame)
  }, [shownIndex])

  const scene = () => {
    if (target === null || size === null) return null
    const step = run.steps[target.index]!
    const pressing = step.advance === 'press'
    const hole = holeOf(target.rect)
    const fingerBelow = pressing ? Math.max(0, FINGER_SIZE - FINGER_TIP.y - target.rect.height / 2) : 0
    const place = placeTutorial({ ...size, safeTop: COVERED_TOP }, hole, bubbleHeight ?? 0, FIGURE_HEIGHT * FIGURE_SCALE, fingerBelow)
    const glide = moves && placed ? GLIDE : ''
    return (
      <>
        <Light hole={hole} glide={glide} moves={moves} />
        <Blockers hole={pressing && target.index === run.index ? hole : null} />
        {figure === null ? null : <Standing figure={figure} feet={place.figure} flip={place.flip} glide={glide} moves={moves} />}
        <div
          ref={bubble}
          role="dialog"
          aria-label="튜토리얼"
          tabIndex={-1}
          className={`pointer-events-auto absolute flex flex-col gap-1.5 rounded-[20px] bg-popover px-4 py-3.5 drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)] outline-none ${glide}`}
          style={{ ...place.bubble, opacity: bubbleHeight === null ? 0 : undefined }}
        >
          <SideCaret flip={place.flip} />
          <BubbleContent step={step} index={target.index} count={run.steps.length} types={moves} />
        </div>
        {pressing ? <Finger rect={target.rect} glide={glide} moves={moves} /> : null}
      </>
    )
  }

  return (
    <div ref={root} data-tutorial-layer="" className="pointer-events-none fixed inset-0 z-[58] overflow-hidden">
      {/* 보던 단계에서 다시 섰을 때다. 가리킬 곳을 찾기 전에도 페이지가 눌리지 않는다. */}
      {target === null && run.index > 0 ? <Blockers hole={null} /> : null}
      {scene()}
    </div>
  )
}
