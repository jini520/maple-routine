/**
 * 튜토리얼 동작 하나의 그림. 데모 화면을 어둡게 하고 가리킬 곳만 밝힌 뒤 대표 캐릭터가 그 옆에서 말한다
 */
import {
  placeTutorial,
  placeTutorialCenter,
  TUTORIAL_EXIT_ROW,
  TUTORIAL_GROUP,
  type AnchorRect,
  type TutorialPlacement,
} from '@maple-routine/core/features/tutorial/placement'
import type { TutorialIntro, TutorialMove } from '@maple-routine/core/features/tutorial/steps'
import type { TutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { keepParticles, useTypedText } from '@maple-routine/core/features/tutorial/use-typed-text'
import { POINTING_HAND } from '@maple-routine/tokens/icon-paths'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../molecules/RepresentativeFigure'

/** 밝힌 곳이 버튼보다 큰 몫 */
const HOLE_PAD = 5
const MIN_RADIUS = 14

const FIGURE_SCALE = 0.95
const FINGER_SIZE = 46
const FINGER_TIP = { x: POINTING_HAND.tip.x * FINGER_SIZE, y: POINTING_HAND.tip.y * FINGER_SIZE }

/** 밝힌 곳이 이보다 넓으면 가운데의 글을 가리지 않게 손가락을 오른쪽에 둔다 */
const WIDE_TARGET = 180
/** 밝힌 곳이 좁고 이보다 높으면 아래쪽에 적힌 이름을 가리지 않게 손가락을 아래 끝에 둔다 */
const TALL_TARGET = 64
/** 같은 설명을 읽는 동안 말풍선을 그대로 두려면 밝힌 곳 아래로 비어 있어야 하는 높이. 손가락이 그만큼 내려온다 */
const KEEP_CLEAR = 40

/** 다음 동작의 위치로 옮겨 가는 밝힌 곳과 손가락 */
const GLIDE = 'transition-[left,top,width,height] duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]'

/** 가리키는 요소의 위치와 모서리 */
export interface TutorialMark extends AnchorRect {
  readonly radius: number
  /** 가리키는 요소가 든 창 */
  readonly frame?: AnchorRect
}

const NEXT_FINGER_BELOW = 14

/** 말풍선 오른쪽 아래의 `다음` */
function nextOf({ place: { bubble }, bubbleHeight }: Placed): AnchorRect {
  return { left: bubble.left + bubble.width - 40, top: bubble.top + bubbleHeight - 27, width: 24, height: 24 }
}

/** 창 바닥의 버튼 바로 위에 서는 안내 줄의 높이 */
const FOOTER_NOTE = 64
/** 난이도 캡슐 위에 선, 고른 보스의 높이 */
const PICKED_BOSS = 110

/** 말풍선이 비켜 설 곳. 창 위에 설 높이가 되면 창 전체를 비운다 */
function litOf(rect: TutorialMark, hasNext: boolean, room: number, above: number): AnchorRect {
  const hole = holeOf(rect)
  const { frame } = rect
  if (frame !== undefined && frame.top - 10 >= room) return { ...hole, top: frame.top, height: frame.height }
  if (above > 0) return { ...hole, top: hole.top - above, height: hole.height + above }
  return hasNext ? { ...hole, top: hole.top - NEXT_FINGER_BELOW, height: hole.height + NEXT_FINGER_BELOW } : hole
}

function holeOf(rect: TutorialMark): TutorialMark {
  const width = rect.width + HOLE_PAD * 2
  const height = rect.height + HOLE_PAD * 2
  const radius = Math.min(Math.max(MIN_RADIUS, rect.radius + HOLE_PAD), width / 2, height / 2)
  return { left: rect.left - HOLE_PAD, top: rect.top - HOLE_PAD, width, height, radius }
}

/** 손가락 끝이 닿는 곳 */
function tipOf({ left, top, width, height }: AnchorRect): { readonly left: number; readonly top: number } {
  const wide = width > WIDE_TARGET
  return { left: left + width * (wide ? 0.72 : 0.5), top: top + height * (wide ? 0.55 : height > TALL_TARGET ? 0.92 : 0.6) }
}

/** 밝힌 곳만 비우고 화면을 덮는 어두운 바탕과 둘레의 빛 */
function Light({ hole, glide, moves }: { readonly hole: TutorialMark; readonly glide: string; readonly moves: boolean }) {
  const { radius, ...box } = hole
  return (
    <>
      <div
        className={`absolute ${glide}`}
        style={{ ...box, borderRadius: radius, boxShadow: '0 0 0 150vmax color-mix(in srgb, var(--color-scrim) 55%, transparent)' }}
      />
      <div className={`absolute ${glide}`} style={{ ...box, borderRadius: radius }}>
        <div
          className={`absolute inset-0 rounded-[inherit] shadow-[0_0_18px_5px_color-mix(in_srgb,var(--color-accent)_70%,transparent)] ${moves ? 'animate-tutorial-glow' : ''}`}
        />
      </div>
    </>
  )
}

function Finger({ rect, glide, moves }: { readonly rect: AnchorRect; readonly glide: string; readonly moves: boolean }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute z-[2] size-0 ${glide}`} style={tipOf(rect)}>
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

/** 발끝을 `feet` 에 두고 가만히 선 대표 캐릭터 */
function Standing({
  figure,
  feet,
  flip,
}: {
  readonly figure: TutorialFigure
  readonly feet: CSSProperties
  readonly flip: boolean
}) {
  return (
    <div className="absolute size-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.28)]" style={feet}>
      <div className="absolute bottom-0" style={{ left: -FIGURE_WIDTH / 2 }}>
        <div className="origin-bottom" style={{ transform: `scale(${flip ? -FIGURE_SCALE : FIGURE_SCALE}, ${FIGURE_SCALE})` }}>
          <RepresentativeFigure name={figure.name} imageUrl={figure.imageUrl} />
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
      className={`absolute bottom-[41px] fill-popover ${flip ? '-right-[7px] -scale-x-100' : '-left-[7px]'}`}
    >
      <path d="M8 0 L1.3 5.6 Q-0.3 7 1.3 8.4 L8 14 Z" />
    </svg>
  )
}

function BubbleContent({ move, step, count, hasNext, isLast, open, moves, onSkip, onNext }: Omit<TutorialSceneProps, 'rect' | 'screen' | 'figure' | 'onPress'>) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-hover px-2 py-0.5 text-xs font-semibold text-text-muted">{move.label}</span>
        {/* 마지막 단계에는 넘어갈 단계가 없다. */}
        {step < count - 1 ? (
          <button type="button" onClick={open ? onSkip : undefined} className="-m-2 shrink-0 p-2 text-xs font-semibold text-text-muted hover:text-text">
            건너뛰기
          </button>
        ) : null}
      </div>
      <h2 className="text-sm font-bold break-keep text-text">{move.title}</h2>
      <TypedText key={move.text} text={keepParticles(move.text)} types={moves} />
      {count > 1 || hasNext ? (
        <div className="mt-1 flex items-end gap-3">
          <div aria-hidden="true" className="flex flex-1 items-end gap-1">
            {Array.from({ length: count }, (_, each) => (
              <span key={each} className="flex flex-1 flex-col gap-1">
                {each === step ? <span className="self-end text-xs font-semibold text-text-muted">{`${move.turn}/${move.turns}`}</span> : null}
                <span className={`h-1 rounded-full ${each <= step ? 'bg-accent' : 'bg-control-track'}`} />
              </span>
            ))}
          </div>
          {move.advance === 'look' ? (
            <button type="button" onClick={open ? onNext : undefined} className="-m-2 p-2 text-xs/4 font-semibold text-accent-ink">
              {isLast ? '확인' : '다음'}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

/**
 * 화면 맨 위 오른쪽의 `튜토리얼 종료하기`. 데모 화면이 비워 둔 맨 윗줄에 선다.
 *
 * @example <TutorialExit onExit={exitTutorial} />
 */
export function TutorialExit({ onExit }: { readonly onExit: () => void }) {
  return (
    <button
      type="button"
      onClick={onExit}
      className="absolute top-0 right-0 z-[1] px-4 text-sm font-semibold text-white hover:underline"
      style={{ height: TUTORIAL_EXIT_ROW }}
    >
      튜토리얼 종료하기
    </button>
  )
}

/**
 * 가운데에서 그 페이지를 소개하며 가이드를 볼지 묻는 첫 화면의 말풍선과 캐릭터. 어두운 바탕은 부르는 쪽이 깐다
 *
 * @example <TutorialIntroBubble intro={run.intro} figure={figure} onDecline={declineTutorial} onAccept={acceptTutorial} />
 */
export function TutorialIntroBubble({
  intro,
  figure,
  onDecline,
  onAccept,
}: {
  readonly intro: TutorialIntro
  readonly figure: TutorialFigure | null
  readonly onDecline: () => void
  readonly onAccept: () => void
}) {
  const button = 'h-9 flex-1 rounded-full text-xs font-semibold'
  return (
    <div className="relative w-full" style={{ maxWidth: TUTORIAL_GROUP.width, paddingLeft: TUTORIAL_GROUP.lane }}>
      {figure === null ? null : (
        <Standing figure={figure} feet={{ left: TUTORIAL_GROUP.figureCenter, bottom: -TUTORIAL_GROUP.feetBelow }} flip={false} />
      )}
      <div className="relative flex flex-col gap-1.5 rounded-[20px] bg-popover px-4 py-3.5 break-keep drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)]">
        <SideCaret flip={false} />
        <h2 className="text-sm font-bold text-text">{intro.label}</h2>
        <p className="text-sm text-text">{intro.text}</p>
        <p className="text-sm text-text">가이드를 볼까요?</p>
        <div className="mt-1.5 flex gap-2">
          <button type="button" onClick={onDecline} className={`${button} bg-accent-soft text-accent-ink`}>
            건너뛰기
          </button>
          <button type="button" onClick={onAccept} className={`${button} bg-accent text-on-accent`}>
            보기
          </button>
        </div>
      </div>
    </div>
  )
}

interface ScreenSize {
  readonly width: number
  readonly height: number
  readonly safeTop: number
}

/** 놓인 말풍선과 캐릭터, 그리고 놓을 때의 단계 · 화면 · 말풍선 높이 */
interface Placed {
  readonly step: number
  /** 화면 가운데에 놓인 단계 시작인가 */
  readonly isStart: boolean
  readonly screen: ScreenSize
  readonly bubbleHeight: number
  readonly place: TutorialPlacement
}

const isSameScreen = (a: ScreenSize, b: ScreenSize): boolean => a.width === b.width && a.height === b.height && a.safeTop === b.safeTop

/** 지금 놓인 말풍선과 캐릭터가 밝힌 곳이나 그 아래의 손가락을 가리나 */
function covers({ place: { bubble, figure }, bubbleHeight }: Placed, hole: AnchorRect): boolean {
  const halfFigure = (FIGURE_WIDTH * FIGURE_SCALE) / 2
  const left = Math.min(bubble.left, figure.left - halfFigure)
  const right = Math.max(bubble.left + bubble.width, figure.left + halfFigure)
  const top = Math.min(bubble.top, figure.top - FIGURE_HEIGHT * FIGURE_SCALE)
  const bottom = Math.max(bubble.top + bubbleHeight, figure.top)
  return hole.left < right && left < hole.left + hole.width && hole.top < bottom && top < hole.top + hole.height + KEEP_CLEAR
}

export interface TutorialSceneProps {
  readonly move: TutorialMove
  /** 이 동작이 든 단계의 순번. 0 부터 센다 */
  readonly step: number
  /** 단계의 수. 하나뿐이면 막대를 그리지 않는다 */
  readonly count: number
  /** 이 단계에 `다음` 을 누르는 동작이 있나. 같은 단계에서 말풍선의 높이가 바뀌지 않게 버튼의 높이를 비워 둔다 */
  readonly hasNext: boolean
  readonly isLast: boolean
  /** 가리키는 요소. 층의 왼쪽 위에서 잰다. 같은 위치면 같은 묶음을 준다 */
  readonly rect: TutorialMark
  /** 층의 크기와 위에서 가려진 높이 */
  readonly screen: ScreenSize
  /** 밝힌 곳과 말풍선의 버튼을 누를 수 있나. 다음에 밝힐 곳을 재는 동안은 거짓이다 */
  readonly open: boolean
  readonly figure: TutorialFigure | null
  /** 거짓이면(움직임 줄이기) 멈춘 그림이고 글도 다 찍혀 있다 */
  readonly moves: boolean
  /** `건너뛰기`. 다음 단계의 시작으로 간다 */
  readonly onSkip: () => void
  readonly onNext: () => void
  readonly onPress: () => void
}

/**
 * 튜토리얼 동작 하나. 층의 크기를 채운 상자 안, 데모 화면 위에 놓는다.
 *
 * 누르는 동작은 밝힌 곳 위의 투명한 버튼이 받는다. 같은 단계의 동작이 이어지는 동안 말풍선과 캐릭터는 밝힌 곳을 가릴 때만 옮겨 서고, 옮길 때는
 * 다음 위치에 바로 선다. 밝힌 곳과 손가락은 옮겨 간다.
 *
 * @example <TutorialScene move={move} step={0} count={4} hasNext={false} isLast={false} rect={rect} screen={screen} open figure={figure} moves onSkip={skipTutorialStep} onNext={advanceTutorial} onPress={pressTutorial} />
 */
export function TutorialScene({ rect, screen, open, figure, onPress, ...content }: TutorialSceneProps) {
  const { move, moves, hasNext } = content
  const bubble = useRef<HTMLDivElement>(null)
  const [placed, setPlaced] = useState<Placed | null>(null)
  const pressing = move.advance === 'press'
  const hole = holeOf(rect)
  const { width, height, safeTop } = screen
  const { step, isStart, anchor } = move

  useLayoutEffect(() => {
    if (bubble.current === null) return
    const bubbleHeight = bubble.current.offsetHeight
    const room = safeTop + Math.max(bubbleHeight, FIGURE_HEIGHT * FIGURE_SCALE)
    // 난이도 캡슐은 그 자체가 창이라 든 창을 따지지 않는다.
    const isCapsule = anchor === 'party-boss-capsule'
    const lit = litOf(isCapsule ? { ...rect, frame: undefined } : rect, hasNext, room, isCapsule ? PICKED_BOSS : anchor === 'sheet-save' ? FOOTER_NOTE : 0)
    const isInTallFrame = rect.frame !== undefined && rect.frame.top - 10 < room
    const fingerBelow = pressing ? tipOf(rect).top + FINGER_SIZE - FINGER_TIP.y - (rect.top + rect.height) : 0
    const next = { step, isStart, screen: { width, height, safeTop }, bubbleHeight }
    setPlaced((before) =>
      isStart ? { ...next, place: placeTutorialCenter(next.screen, bubbleHeight) } :
      before !== null &&
      before.step === step &&
      !before.isStart &&
      before.bubbleHeight === bubbleHeight &&
      isSameScreen(before.screen, next.screen) &&
      !covers(before, lit)
        ? before
        : { ...next, place: placeTutorial({ ...next.screen, height: height - (hasNext ? NEXT_FINGER_BELOW : 0) }, lit, bubbleHeight, FIGURE_HEIGHT * FIGURE_SCALE, Math.max(0, fingerBelow), isInTallFrame) },
    )
  }, [step, pressing, rect, width, height, safeTop, hasNext, isStart, anchor])

  // 말풍선을 놓기 전에 높이를 재려면 폭은 맞아야 한다.
  const place = placed?.place ?? placeTutorial(screen, hole, 0, FIGURE_HEIGHT * FIGURE_SCALE)
  const glide = moves ? GLIDE : ''
  return (
    <>
      {isStart ? (
        <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--color-scrim)_55%,transparent)]" />
      ) : (
        <Light hole={hole} glide={glide} moves={moves} />
      )}
      {figure === null || placed === null ? null : <Standing figure={figure} feet={place.figure} flip={place.flip} />}
      <div
        ref={bubble}
        data-tutorial-bubble=""
        role="dialog"
        aria-label="튜토리얼"
        tabIndex={-1}
        className="absolute z-[1] flex flex-col gap-1.5 rounded-[20px] bg-popover px-4 py-3.5 drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)] outline-none"
        style={{ ...place.bubble, opacity: placed === null ? 0 : undefined }}
      >
        <SideCaret flip={place.flip} />
        <BubbleContent open={open} {...content} />
      </div>
      {pressing && open ? (
        <button
          type="button"
          data-tutorial-press=""
          aria-label="다음"
          onClick={onPress}
          className="absolute"
          style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height, borderRadius: hole.radius }}
        />
      ) : null}
      {pressing ? <Finger rect={rect} glide={glide} moves={moves} /> : placed === null ? null : <Finger rect={nextOf(placed)} glide={glide} moves={moves} />}
    </>
  )
}
