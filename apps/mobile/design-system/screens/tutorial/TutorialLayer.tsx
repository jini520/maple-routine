/**
 * 튜토리얼 층의 브라우저 판. 앱처럼 화면을 어둡게 하고 가리킬 곳만 밝힌 뒤 대표 캐릭터가 그 옆에서 말한다.
 *
 * 움직임은 옮기지 않고 글이 다 찍힌 멈춘 한 장을 그린다. 앱은 단계와 캐릭터를 스토어에서 읽고, 브라우저 판은 장면 값으로 받는다. 가리킬 곳은 층을
 * 놓은 상자 안에서 이름으로 찾아 잰다
 */
import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import { placeTutorial, type AnchorRect } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialAnchor, TutorialStep } from '@maple-routine/core/features/tutorial/steps'
import { withHexAlpha } from '@maple-routine/core/lib/color'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { POINTING_HAND } from '@maple-routine/tokens/icon-paths'
import { useLayoutEffect, useRef, useState } from 'react'

import { FLOATING_PLATE_SHADOW } from '../../../src/lib/theme/floating-plate'
import { buildPopoverScopeVariables } from '../../../src/theme/theme-vars'
import { DESIGN_TOP_SAFE_AREA_PX } from '../../device'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { PopoverCaret } from '../../parts/molecules/Popover'
import { useThemeAppearance } from '../../theme'
import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../today/widgets/RepresentativeFigure'

const HOLE_PAD = 5
const HOLE_RADIUS = 14
/** 밝힌 곳을 원이나 알약으로 그리는 버튼 */
const ROUND_ANCHORS: ReadonlySet<TutorialAnchor> = new Set(['boss-manage-save', 'calculator-menu', 'party-add', 'party-repeat', 'party-time-button'])

const FINGER_SIZE = 46
const FINGER_TIP = { x: POINTING_HAND.tip.x * FINGER_SIZE, y: POINTING_HAND.tip.y * FINGER_SIZE }
const FIGURE_SCALE = 1.7

/** 화면을 다 덮을 만큼 두꺼운 그림자 */
const SCRIM_REACH_PX = 1200

/** 다시 재는 사이와 횟수. 그림과 글꼴이 늦게 오면 가리킬 곳의 위치가 바뀐다. 뒤에 있는 탭은 그려지지 않아 프레임으로 센다 */
const REMEASURE = { everyMs: 300, times: 20 } as const

const FULL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' } as const

interface Measured {
  readonly rect: AnchorRect
  readonly screen: { readonly width: number; readonly height: number }
  readonly bubbleHeight: number
}

/** 층의 왼쪽 위에서 잰 가리킬 곳과, 층 · 말풍선의 크기. 말풍선의 폭은 화면 폭으로 정해져서 위치를 정하기 전에도 높이가 같다 */
function measureIn(layer: HTMLElement, bubble: HTMLElement, anchor: TutorialAnchor): Measured | null {
  const node = layer.parentElement?.querySelector<HTMLElement>(`[data-tutorial="${anchor}"]`) ?? null
  if (node === null) return null
  const outer = layer.getBoundingClientRect()
  const inner = node.getBoundingClientRect()
  // 캔버스는 판을 키우고 줄여 그리므로, 화면에서 잰 값을 판의 배수로 나눠 앱의 px 로 돌린다
  const scale = layer.offsetWidth === 0 ? 1 : outer.width / layer.offsetWidth
  return {
    rect: { left: (inner.left - outer.left) / scale, top: (inner.top - outer.top) / scale, width: inner.width / scale, height: inner.height / scale },
    screen: { width: layer.offsetWidth, height: layer.offsetHeight },
    bubbleHeight: bubble.offsetHeight,
  }
}

function Finger({ rect }: { readonly rect: AnchorRect }): React.JSX.Element {
  return (
    <svg
      data-testid="tutorial-finger"
      aria-hidden="true"
      width={FINGER_SIZE}
      height={FINGER_SIZE}
      viewBox={POINTING_HAND.viewBox}
      style={{ position: 'absolute', left: rect.left + rect.width / 2 - FINGER_TIP.x, top: rect.top + rect.height / 2 - FINGER_TIP.y, overflow: 'visible' }}
    >
      <path d={POINTING_HAND.outline} fill="#ffffff" stroke="#1c1917" strokeWidth={1.1} strokeLinejoin="round" />
      <path d={POINTING_HAND.knuckles} stroke="#1c1917" strokeWidth={1.1} strokeLinecap="round" fill="none" />
    </svg>
  )
}

/** 튜토리얼 층의 장면 값 */
export interface TutorialLayerScene {
  readonly step: TutorialStep
  /** 보여 줄 단계 가운데 몇 번째인가. 0 부터 센다 */
  readonly index: number
  readonly count: number
  readonly figure: { readonly name: string; readonly imageUrl: string }
}

/**
 * 튜토리얼 한 단계. 화면을 채운 상자 안에서 화면 뒤에 놓는다
 * @example <TutorialLayer step={steps[0]} index={0} count={steps.length} figure={ADELE} />
 */
export function TutorialLayer({ step, index, count, figure }: TutorialLayerScene): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const layer = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState<Measured | null>(null)

  useLayoutEffect(() => {
    const measure = (): void => {
      if (layer.current !== null && bubble.current !== null) setMeasured(measureIn(layer.current, bubble.current, step.anchor))
    }
    measure()
    let frame = 0
    let left: number = REMEASURE.times
    let due = 0
    const tick = (now: number): void => {
      if (now >= due) {
        measure()
        due = now + REMEASURE.everyMs
        left -= 1
      }
      if (left > 0) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [step.anchor])

  const rect = measured?.rect ?? { left: 0, top: 0, width: 0, height: 0 }
  const screen = { ...(measured?.screen ?? { width: 0, height: 0 }), safeTop: DESIGN_TOP_SAFE_AREA_PX }
  const hole = { left: rect.left - HOLE_PAD, top: rect.top - HOLE_PAD, width: rect.width + HOLE_PAD * 2, height: rect.height + HOLE_PAD * 2 }
  const round = Math.min(hole.width, hole.height) / 2
  const light = { position: 'absolute', ...hole, borderRadius: ROUND_ANCHORS.has(step.anchor) ? round : Math.min(HOLE_RADIUS, round) } as const
  const fingerBelow = step.advance === 'press' ? Math.max(0, FINGER_SIZE - FINGER_TIP.y - rect.height / 2) : 0
  const place = placeTutorial(screen, hole, measured?.bubbleHeight ?? 0, FIGURE_HEIGHT * FIGURE_SCALE, fingerBelow)

  return (
    <div ref={layer} data-testid="tutorial-layer" style={{ ...FULL, zIndex: 20, visibility: measured === null ? 'hidden' : undefined }}>
      <div style={{ ...light, boxShadow: `0 0 0 ${SCRIM_REACH_PX}px ${definition.scrim}` }} />
      <div style={{ ...light, boxShadow: `0 0 18px 5px ${withHexAlpha(definition.primary, 0.7)}` }} />
      <div style={{ position: 'absolute', left: place.figure.left - FIGURE_WIDTH / 2, top: place.figure.top - FIGURE_HEIGHT }}>
        <div style={{ transform: `scale(${place.flip ? -FIGURE_SCALE : FIGURE_SCALE}, ${FIGURE_SCALE})`, transformOrigin: '50% 100%' }}>
          <RepresentativeFigure name={figure.name} imageUrl={figure.imageUrl} unavailable={false} motion={DEFAULT_FIGURE_MOTION} active={false} ready={false} testIdPrefix="tutorial-figure" />
        </div>
      </div>
      <div
        ref={bubble}
        data-testid="tutorial-bubble"
        className="rn-view gap-1.5 rounded-[14px] bg-surface px-4 py-3.5"
        style={{
          ...buildPopoverScopeVariables(definition),
          position: 'absolute',
          ...place.bubble,
          boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW),
          wordBreak: 'keep-all',
        }}
      >
        <PopoverCaret edge={place.flip ? 'right' : 'left'} top={22} />
        <View className="flex-row items-start justify-between gap-2">
          <Text className="min-w-0 shrink text-sm font-bold text-text">{step.title}</Text>
          <View className="shrink-0 pt-0.5">
            <Text className="text-xs font-semibold text-text-muted">건너뛰기</Text>
          </View>
        </View>
        <Text className="text-sm text-text">{step.text}</Text>
        {(count > 1 || step.advance === 'next') && (
          <View className="mt-1 min-h-[17px] flex-row items-center gap-3">
            <View className="flex-1 flex-row gap-1" aria-hidden>
              {count > 1 &&
                Array.from({ length: count }, (_, each) => (
                  <View key={each} className={`h-1 flex-1 rounded-full ${each <= index ? 'bg-primary' : 'bg-control-track'}`} />
                ))}
            </View>
            {step.advance === 'next' && <Text className="text-xs font-semibold text-primary-ink">{index === count - 1 ? '확인' : '다음'}</Text>}
          </View>
        )}
      </div>
      {step.advance === 'press' && <Finger rect={rect} />}
    </div>
  )
}
