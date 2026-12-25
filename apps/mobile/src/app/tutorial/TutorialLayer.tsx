/**
 * 화면을 어둡게 하고 가리킬 곳만 밝힌 뒤 대표 캐릭터가 그 옆에서 말하는 층.
 *
 * 직접 누르는 단계는 밝힌 곳만 비우고 둘레를 막아서 화면의 버튼이 그대로 눌린다. 설명 단계와 다음 위치를 재는 동안은 전부 막는다.
 */
import { useEffect, useRef, useState } from 'react'
import { BackHandler, Pressable, StyleSheet, View, type ViewStyle } from 'react-native'
import { vars } from 'nativewind'
import { useReducedMotion } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import { advanceTutorial, skipTutorial, type TutorialRun } from '@maple-routine/core/features/tutorial/store'
import type { TutorialAnchor, TutorialStep } from '@maple-routine/core/features/tutorial/steps'
import { useTutorialFigure, type TutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { withHexAlpha } from '@maple-routine/core/lib/color'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import { Text } from '../../components/atoms'
import { PopoverCaret } from '../../components/molecules/Popover/Popover'
import { useAppFocused } from '../../hooks/useAppFocused'
import { AnimatedView } from '../../lib/nativewind-interop'
import { useBottomSafeAreaPx, useTopSafeAreaPx } from '../../lib/safe-area'
import { FLOATING_PLATE_SHADOW } from '../../lib/theme/floating-plate'
import type { AnchorRect } from '../../lib/tutorial-anchor-registry'
import { useThemeAppearance } from '../../theme/context'
import { buildPopoverScopeVariables } from '../../theme/theme-vars'
import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../today/widgets/RepresentativeFigure'
import { useFigureReady } from '../today/widgets/useFigureStep'
import { APPEAR, BOB, FINGER_PRESS, GLIDE, GLOW, RIPPLE } from './tutorial-motion'
import { TUTORIAL_FIGURE_SCALE, placeTutorial } from './tutorial-placement'
import { useTutorialTarget } from './use-tutorial-target'

/** 밝힌 곳이 버튼보다 큰 몫 */
const HOLE_PAD = 5
const HOLE_RADIUS = 14
/** 밝힌 곳을 원이나 알약으로 그리는 버튼 */
const ROUND_ANCHORS: ReadonlySet<TutorialAnchor> = new Set(['calculator-menu', 'party-add', 'party-repeat', 'party-time-button'])
/** 시트 바닥의 버튼 줄과 하단바가 가리는 높이. 가리킬 곳이 이보다 아래면 굴린다 */
const COVERED_BOTTOM = 96

const FINGER_SIZE = 46
/** 손가락 그림에서 끝의 위치. 24 칸 그림의 (8, 2) 다 */
const FINGER_TIP = { x: (8 / 24) * FINGER_SIZE, y: (2 / 24) * FINGER_SIZE }
const FINGER_PATH =
  'M6 14V4a2 2 0 1 1 4 0v5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v1a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82z'
const RIPPLE_SIZE = 44

const TYPE_MS = 42

function holeOf(rect: AnchorRect): AnchorRect {
  return {
    left: rect.left - HOLE_PAD,
    top: rect.top - HOLE_PAD,
    width: rect.width + HOLE_PAD * 2,
    height: rect.height + HOLE_PAD * 2,
  }
}

function radiusOf(anchor: TutorialAnchor, hole: AnchorRect): number {
  const round = Math.min(hole.width, hole.height) / 2
  return ROUND_ANCHORS.has(anchor) ? round : Math.min(HOLE_RADIUS, round)
}

/** 밝힌 곳만 비우고 화면을 덮는 어두운 바탕과 둘레의 빛. 바탕은 안쪽 모서리가 밝힌 곳인 두꺼운 테두리 하나다. */
function Light(props: { hole: AnchorRect; radius: number; reach: number; index: number; moves: boolean }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { hole, radius, reach } = props
  const box: ViewStyle = { position: 'absolute', ...hole, borderRadius: radius }
  return (
    <>
      <AnimatedView
        testID="tutorial-scrim"
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: hole.left - reach,
            top: hole.top - reach,
            width: hole.width + reach * 2,
            height: hole.height + reach * 2,
            borderWidth: reach,
            borderRadius: reach + radius,
            borderColor: definition.scrim,
            // iOS 는 자르는 상자의 테두리만 GPU 로 그린다. 없으면 테두리 전체를 비트맵으로 만든다.
            overflow: 'hidden',
          },
          props.moves && GLIDE,
        ]}
      />
      {/* 빛은 미끄러지지 않고 다음 위치에서 새로 밝아진다. 그림자는 크기가 바뀔 때마다 다시 그려야 한다. */}
      <AnimatedView key={props.index} pointerEvents="none" style={[box, props.moves && { ...APPEAR, animationDelay: '380ms' }]}>
        <AnimatedView
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius, boxShadow: `0px 0px 18px 5px ${withHexAlpha(definition.primary, 0.7)}` },
            props.moves && GLOW,
          ]}
        />
      </AnimatedView>
    </>
  )
}

/** 화면이 눌리지 않게 덮는 막. `hole` 을 주면 그곳만 비운다. */
function Blockers({ hole }: { hole: AnchorRect | null }): React.JSX.Element {
  if (hole === null) return <View testID="tutorial-blocker" style={StyleSheet.absoluteFill} />
  const bottom = hole.top + hole.height
  return (
    <>
      <View testID="tutorial-blocker" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(0, hole.top) }} />
      <View testID="tutorial-blocker" style={{ position: 'absolute', left: 0, right: 0, top: bottom, bottom: 0 }} />
      <View
        testID="tutorial-blocker"
        style={{ position: 'absolute', left: 0, top: hole.top, width: Math.max(0, hole.left), height: hole.height }}
      />
      <View
        testID="tutorial-blocker"
        style={{ position: 'absolute', left: hole.left + hole.width, right: 0, top: hole.top, height: hole.height }}
      />
    </>
  )
}

function Finger({ rect, moves }: { rect: AnchorRect; moves: boolean }): React.JSX.Element {
  return (
    <AnimatedView
      testID="tutorial-finger"
      aria-hidden
      pointerEvents="none"
      style={[
        { position: 'absolute', left: rect.left + rect.width / 2, top: rect.top + rect.height / 2, width: 0, height: 0 },
        moves && GLIDE,
      ]}
    >
      {moves && (
        <AnimatedView
          className="bg-primary"
          style={[
            {
              position: 'absolute',
              left: -RIPPLE_SIZE / 2,
              top: -RIPPLE_SIZE / 2,
              width: RIPPLE_SIZE,
              height: RIPPLE_SIZE,
              borderRadius: RIPPLE_SIZE / 2,
            },
            RIPPLE,
          ]}
        />
      )}
      <AnimatedView
        style={[
          {
            position: 'absolute',
            left: -FINGER_TIP.x,
            top: -FINGER_TIP.y,
            width: FINGER_SIZE,
            height: FINGER_SIZE,
            transformOrigin: [FINGER_TIP.x, FINGER_TIP.y, 0],
          },
          moves && FINGER_PRESS,
        ]}
      >
        <Svg width={FINGER_SIZE} height={FINGER_SIZE} viewBox="0 0 24 24">
          <Path d={FINGER_PATH} fill="#ffffff" stroke="#1c1917" strokeWidth={1.1} strokeLinejoin="round" />
          <Path d="M10 9v2.4M14 10v1.8M18 11v1.4" stroke="#1c1917" strokeWidth={1.1} strokeLinecap="round" fill="none" />
        </Svg>
      </AnimatedView>
    </AnimatedView>
  )
}

/** 발끝을 `left` · `top` 에 두고 선 대표 캐릭터 */
function Standing(props: {
  figure: TutorialFigure
  left: number
  top: number
  flip: boolean
  moves: boolean
}): React.JSX.Element {
  const appFocused = useAppFocused()
  const ready = useFigureReady(props.figure.imageUrl, props.figure.motion, false)
  return (
    <AnimatedView
      pointerEvents="none"
      style={[{ position: 'absolute', left: props.left, top: props.top, width: 0, height: 0 }, props.moves && GLIDE]}
    >
      <AnimatedView
        style={[
          { position: 'absolute', left: -FIGURE_WIDTH / 2, bottom: 0, width: FIGURE_WIDTH, height: FIGURE_HEIGHT },
          props.moves && BOB,
        ]}
      >
        <View
          style={{
            transformOrigin: 'bottom',
            transform: [{ scaleX: props.flip ? -TUTORIAL_FIGURE_SCALE : TUTORIAL_FIGURE_SCALE }, { scaleY: TUTORIAL_FIGURE_SCALE }],
          }}
        >
          <RepresentativeFigure
            name={props.figure.name}
            imageUrl={props.figure.imageUrl}
            motion={props.figure.motion}
            unavailable={false}
            active={appFocused}
            ready={ready}
            testIdPrefix="tutorial-figure"
          />
        </View>
      </AnimatedView>
    </AnimatedView>
  )
}

/** 한 글자씩 찍히는 설명. 다 찍힌 글이 크기를 먼저 잡고, 스크린리더는 그 글을 읽는다. */
function TypedText({ text, types }: { text: string; types: boolean }): React.JSX.Element {
  const [count, setCount] = useState(types ? 0 : text.length)
  useEffect(() => {
    if (!types) return
    const timer = setInterval(() => {
      setCount((before) => {
        if (before + 1 >= text.length) clearInterval(timer)
        return Math.min(before + 1, text.length)
      })
    }, TYPE_MS)
    return () => clearInterval(timer)
  }, [text, types])

  return (
    <View>
      <Text className="text-sm text-text" style={{ opacity: 0 }}>
        {text}
      </Text>
      <View className="absolute inset-0" aria-hidden>
        <Text className="text-sm text-text">{text.slice(0, count)}</Text>
      </View>
    </View>
  )
}

function Bubble(props: { step: TutorialStep; index: number; count: number; flip: boolean; types: boolean }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { step, index, count } = props
  return (
    <View
      testID="tutorial-bubble"
      className="gap-1.5 rounded-[14px] bg-surface px-4 py-3.5"
      style={[vars(buildPopoverScopeVariables(definition)), { boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW) }]}
    >
      <PopoverCaret edge={props.flip ? 'right' : 'left'} top={22} />
      <View className="flex-row items-start justify-between gap-2">
        <Text className="min-w-0 shrink text-sm font-bold text-text">{step.title}</Text>
        <Pressable role="button" onPress={skipTutorial} hitSlop={12} className="shrink-0 pt-0.5">
          <Text className="text-xs font-semibold text-text-muted">건너뛰기</Text>
        </Pressable>
      </View>
      <TypedText key={index} text={step.text} types={props.types} />
      {(count > 1 || step.advance === 'next') && (
        <View className="mt-1 min-h-[17px] flex-row items-center gap-3">
          <View className="flex-1 flex-row gap-1" aria-hidden>
            {count > 1 &&
              Array.from({ length: count }, (_, each) => (
                <View key={each} className={`h-1 flex-1 rounded-full ${each <= index ? 'bg-primary' : 'bg-control-track'}`} />
              ))}
          </View>
          {step.advance === 'next' && (
            <Pressable testID="tutorial-next" role="button" onPress={advanceTutorial} hitSlop={12}>
              <Text className="text-xs font-semibold text-primary-ink">{index === count - 1 ? '확인' : '다음'}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  )
}

export function TutorialLayer({ run }: { run: TutorialRun }): React.JSX.Element {
  const root = useRef<View>(null)
  const moves = !useReducedMotion()
  const safeTop = useTopSafeAreaPx()
  const safeBottom = useBottomSafeAreaPx()
  const figure = useTutorialFigure()
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [bubbleHeight, setBubbleHeight] = useState<number | null>(null)
  /** 처음 자리를 잡은 뒤에만 미끄러진다. 먼저 걸면 말풍선이 엉뚱한 곳에서 미끄러져 들어온다 */
  const [placed, setPlaced] = useState(false)
  const target = useTutorialTarget(root, run, { top: safeTop + 8, bottom: size.height - safeBottom - COVERED_BOTTOM })

  // 단계가 넘어가며 열린 시트가 뒤로 가기를 나중에 등록해 먼저 받는다. 위치를 잴 때마다 다시 등록해 여기서 끊는다.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      skipTutorial()
      return true
    })
    return () => subscription.remove()
  }, [target])

  const step = target === null ? null : run.steps[target.index]!
  const hole = target === null ? null : holeOf(target.rect)
  const pressing = step?.advance === 'press' && target?.index === run.index
  const glides = moves && placed

  const scene = () => {
    if (target === null || step === null || hole === null) return null
    const fingerBelow = step.advance === 'press' ? FINGER_SIZE - FINGER_TIP.y : 0
    const place = placeTutorial(
      { ...size, safeTop },
      hole,
      bubbleHeight ?? 0,
      Math.max(0, fingerBelow - target.rect.height / 2),
    )
    return (
      <>
        <Light
          hole={hole}
          radius={radiusOf(step.anchor, hole)}
          reach={Math.max(size.width, size.height)}
          index={target.index}
          moves={glides}
        />
        {figure !== null && <Standing figure={figure} {...place.figure} flip={place.flip} moves={glides} />}
        <AnimatedView
          style={[{ position: 'absolute', ...place.bubble, opacity: bubbleHeight === null ? 0 : 1 }, glides && GLIDE]}
          onLayout={(event) => {
            setBubbleHeight(event.nativeEvent.layout.height)
            requestAnimationFrame(() => setPlaced(true))
          }}
        >
          <Bubble step={step} index={target.index} count={run.steps.length} flip={place.flip} types={moves} />
        </AnimatedView>
        {step.advance === 'press' && <Finger rect={target.rect} moves={glides} />}
      </>
    )
  }

  return (
    <View
      ref={root}
      testID="tutorial-layer"
      pointerEvents="box-none"
      accessibilityViewIsModal={step?.advance === 'next'}
      style={StyleSheet.absoluteFill}
      onLayout={(event) => setSize(event.nativeEvent.layout)}
    >
      <Blockers hole={pressing ? hole : null} />
      {scene()}
    </View>
  )
}
