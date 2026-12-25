/**
 * 튜토리얼 한 단계의 그림. 화면을 어둡게 하고 가리킬 곳만 밝힌 뒤 대표 캐릭터가 그 옆에서 말한다
 */
import { placeTutorial, type AnchorRect, type TutorialPlacement } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialStep } from '@maple-routine/core/features/tutorial/steps'
import type { TutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { useTypedText } from '@maple-routine/core/features/tutorial/use-typed-text'
import { POINTING_HAND } from '@maple-routine/tokens/icon-paths'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../molecules/RepresentativeFigure'

/** 밝힌 곳이 버튼보다 큰 몫 */
const HOLE_PAD = 5
const MIN_RADIUS = 14

const FIGURE_SCALE = 0.95
const FINGER_SIZE = 46
const FINGER_TIP = { x: POINTING_HAND.tip.x * FINGER_SIZE, y: POINTING_HAND.tip.y * FINGER_SIZE }

const GLIDE = 'transition-[left,top,width,height] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]'

/** 가리키는 요소의 위치와 모서리 */
export interface TutorialMark extends AnchorRect {
  readonly radius: number
}

function holeOf(rect: TutorialMark): TutorialMark {
  const width = rect.width + HOLE_PAD * 2
  const height = rect.height + HOLE_PAD * 2
  const radius = Math.min(Math.max(MIN_RADIUS, rect.radius + HOLE_PAD), width / 2, height / 2)
  return { left: rect.left - HOLE_PAD, top: rect.top - HOLE_PAD, width, height, radius }
}

/** 밝힌 곳만 비우고 화면을 덮는 어두운 바탕과 둘레의 빛 */
function Light({ hole, glide, moves }: { readonly hole: TutorialMark; readonly glide: string; readonly moves: boolean }) {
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

function BubbleContent({ step, index, count, moves, onSkip, onNext }: Pick<TutorialSceneProps, 'step' | 'index' | 'count' | 'moves' | 'onSkip' | 'onNext'>) {
  return (
    <>
      <div className="flex items-start gap-2">
        <h2 className="min-w-0 flex-1 text-sm font-bold break-keep text-text">{step.title}</h2>
        <button type="button" onClick={onSkip} className="shrink-0 pt-0.5 text-xs font-bold text-text-muted hover:text-text">
          건너뛰기
        </button>
      </div>
      <TypedText key={index} text={step.webText ?? step.text} types={moves} />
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
            <button type="button" onClick={onNext} className="-m-2 p-2 text-xs font-bold text-accent-ink">
              {index === count - 1 ? '확인' : '다음'}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

export interface TutorialSceneProps {
  readonly step: TutorialStep
  /** 보여 줄 단계 가운데 몇 번째인가. 0 부터 센다 */
  readonly index: number
  readonly count: number
  /** 가리키는 요소. 층의 왼쪽 위에서 잰다 */
  readonly rect: TutorialMark
  /** 층의 크기와 위에서 가려진 높이 */
  readonly screen: { readonly width: number; readonly height: number; readonly safeTop: number }
  /** 밝힌 곳의 버튼을 누를 수 있나. 거짓이면 전부 막는다 */
  readonly open: boolean
  readonly figure: TutorialFigure | null
  /** 거짓이면(움직임 줄이기) 멈춘 그림이고 글도 다 찍혀 있다 */
  readonly moves: boolean
  readonly onSkip: () => void
  readonly onNext: () => void
}

/**
 * 튜토리얼 한 단계. 단계가 바뀌면 밝힌 곳 · 말풍선 · 캐릭터가 다음 위치로 미끄러진다. 층의 크기를 채운 상자 안에 놓는다.
 *
 * @example <TutorialScene step={step} index={0} count={4} rect={rect} screen={screen} open figure={figure} moves onSkip={skipTutorial} onNext={advanceTutorial} />
 */
export function TutorialScene({ step, index, count, rect, screen, open, figure, moves, onSkip, onNext }: TutorialSceneProps) {
  const bubble = useRef<HTMLDivElement>(null)
  const [bubbleHeight, setBubbleHeight] = useState<number | null>(null)
  /** 처음 자리를 잡은 뒤에만 미끄러진다. 먼저 걸면 말풍선이 엉뚱한 곳에서 미끄러져 들어온다 */
  const [placed, setPlaced] = useState(false)
  useLayoutEffect(() => {
    if (bubble.current === null) return
    setBubbleHeight(bubble.current.offsetHeight)
    const frame = requestAnimationFrame(() => setPlaced(true))
    return () => cancelAnimationFrame(frame)
  }, [index])

  const pressing = step.advance === 'press'
  const hole = holeOf(rect)
  const fingerBelow = pressing ? Math.max(0, FINGER_SIZE - FINGER_TIP.y - rect.height / 2) : 0
  const place = placeTutorial(screen, hole, bubbleHeight ?? 0, FIGURE_HEIGHT * FIGURE_SCALE, fingerBelow)
  const glide = moves && placed ? GLIDE : ''
  return (
    <>
      <Light hole={hole} glide={glide} moves={moves} />
      <Blockers hole={open ? hole : null} />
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
        <BubbleContent step={step} index={index} count={count} moves={moves} onSkip={onSkip} onNext={onNext} />
      </div>
      {pressing ? <Finger rect={rect} glide={glide} moves={moves} /> : null}
    </>
  )
}
