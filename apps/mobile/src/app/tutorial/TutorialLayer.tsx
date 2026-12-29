/**
 * 데모 화면을 깔아 어둡게 하고 가리킬 곳만 밝힌 뒤 대표 캐릭터가 그 옆에서 말하는 층.
 *
 * 화면 전체를 덮어 뒤에 있는 내 화면은 눌리지 않는다. 데모의 부품도 눌리지 않고, 밝힌 곳 위의 투명한 버튼이 누름을 받아 다음 동작으로
 * 넘긴다.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, Pressable, StyleSheet, View, type ViewStyle } from 'react-native'
import { vars } from 'nativewind'
import { useReducedMotion } from 'react-native-reanimated'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import type { DemoScene } from '@maple-routine/core/features/tutorial/demo/scenes'
import { advanceTutorial, exitTutorial, pressTutorial, skipTutorialStep, type TutorialRun } from '@maple-routine/core/features/tutorial/store'
import type { TutorialAnchor, TutorialMove } from '@maple-routine/core/features/tutorial/steps'
import {
  distanceBetween,
  placeTutorial,
  placeTutorialCenter,
  TUTORIAL_EXIT_ROW,
  tutorialGroupOf,
  type AnchorRect,
  type TutorialPlacement,
  type TutorialScreen,
} from '@maple-routine/core/features/tutorial/placement'
import { useTutorialFigure, type TutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { useTutorialTarget, type TutorialSurface } from '@maple-routine/core/features/tutorial/use-tutorial-target'
import { keepParticles, useTypedText } from '@maple-routine/core/features/tutorial/use-typed-text'
import { withHexAlpha } from '@maple-routine/core/lib/color'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { POINTING_HAND } from '@maple-routine/tokens/icon-paths'

import { Text } from '../../components/atoms'
import { Badge } from '../../components/atoms/Badge/Badge'
import { PopoverCaret } from '../../components/molecules/Popover/Popover'
import { AnimatedView } from '../../lib/nativewind-interop'
import { useBottomSafeAreaPx, useTopSafeAreaPx } from '../../lib/safe-area'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { FLOATING_PLATE_SHADOW } from '../../lib/theme/floating-plate'
import { measureTutorialAnchor, scrollToTutorialAnchor, type AppTutorialRect } from '../../lib/tutorial-anchor-registry'
import { useThemeAppearance } from '../../theme/context'
import { buildPopoverScopeVariables } from '../../theme/theme-vars'
import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../today/widgets/RepresentativeFigure'
import { TutorialDemo } from './demo/TutorialDemo'
import { APPEAR, FINGER_PRESS, GLIDE, GLOW, RIPPLE } from './tutorial-motion'

/** 밝힌 곳이 버튼보다 큰 몫 */
const HOLE_PAD = 5
const HOLE_RADIUS = 14
const NEXT_FINGER_BELOW = 14
/** 밝힌 곳을 원이나 알약으로 그리는 버튼 */
const ROUND_ANCHORS: ReadonlySet<TutorialAnchor> = new Set([
  'boss-manage-save',
  'party-size-plus',
  'boss-profit-drop-add',
  'menu-back',
  'menu-schedule',
  'schedule-pages',
  'ledger-pages',
  'more-settings',
  'api-key-confirm',
  'menu-utility',
  'menu-inventory',
  'calculator-menu',
  'party-add',
  'party-repeat',
  'party-once',
  'party-boss-capsule',
  'party-time-button',
  'cashbook-add',
  'cashbook-income',
])
/** 시트 바닥의 버튼 줄과 하단바가 가리는 높이. 가리킬 곳이 이보다 아래면 굴린다 */
const COVERED_BOTTOM = 96

const FINGER_SIZE = 46
/** 손가락 그림에서 끝의 위치 */
const FINGER_TIP = { x: POINTING_HAND.tip.x * FINGER_SIZE, y: POINTING_HAND.tip.y * FINGER_SIZE }
const RIPPLE_SIZE = 44
/** 밝힌 곳이 이보다 넓으면 가운데의 글을 가리지 않게 손가락을 오른쪽에 둔다 */
const WIDE_TARGET = 180
/** 밝힌 곳이 좁고 이보다 높으면 아래쪽에 적힌 이름을 가리지 않게 손가락을 아래 끝에 둔다 */
const TALL_TARGET = 64

/** 화면에 그리는 캐릭터의 배율 */
const FIGURE_SCALE = 1.7
const FIGURE = { width: FIGURE_WIDTH * FIGURE_SCALE, height: FIGURE_HEIGHT * FIGURE_SCALE }
/** 태블릿에서 말풍선이 밝힌 곳과 이보다 떨어지면 같은 단계라도 밝힌 곳 옆으로 옮긴다 */
const FAR_PX = 160
/** `한 번만` 위에 있는 `매주 반복` 의 높이와 사이. 말풍선이 그 위로 올라가 두 항목을 모두 보인다 */
const ONCE_MENU_ABOVE = 68

function holeOf(rect: AnchorRect): AnchorRect {
  return {
    left: rect.left - HOLE_PAD,
    top: rect.top - HOLE_PAD,
    width: rect.width + HOLE_PAD * 2,
    height: rect.height + HOLE_PAD * 2,
  }
}

/** 말풍선이 비켜 설 곳. `다음` 을 누르는 동작이 있는 단계는 손가락이 말풍선 아래로 나오는 만큼 더 비운다 */
function litOf(rect: AnchorRect, hasNext: boolean): AnchorRect {
  const hole = holeOf(rect)
  return hasNext ? { ...hole, top: hole.top - NEXT_FINGER_BELOW, height: hole.height + NEXT_FINGER_BELOW } : hole
}

/** 말풍선 오른쪽 아래의 `다음` */
function nextOf({ place: { bubble }, bubbleHeight }: Placed): AnchorRect {
  return { left: bubble.left + bubble.width - 40, top: bubble.top + bubbleHeight - 30, width: 24, height: 24 }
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
      {/* 빛은 옮겨 가지 않고 다음 위치에서 새로 밝아진다. 그림자는 크기가 바뀔 때마다 다시 그려야 한다. */}
      <AnimatedView key={props.index} pointerEvents="none" style={[box, props.moves && APPEAR]}>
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

/** 손가락 끝이 닿는 곳 */
function tipOf({ left, top, width, height }: AnchorRect): { left: number; top: number } {
  const wide = width > WIDE_TARGET
  return { left: left + width * (wide ? 0.72 : 0.5), top: top + height * (wide ? 0.55 : height > TALL_TARGET ? 0.92 : 0.6) }
}

function Finger({ rect, moves }: { rect: AnchorRect; moves: boolean }): React.JSX.Element {
  return (
    <AnimatedView
      testID="tutorial-finger"
      aria-hidden
      pointerEvents="none"
      style={[
        { position: 'absolute', ...tipOf(rect), width: 0, height: 0 },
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
        <Svg width={FINGER_SIZE} height={FINGER_SIZE} viewBox={POINTING_HAND.viewBox}>
          <Path d={POINTING_HAND.outline} fill="#ffffff" stroke="#1c1917" strokeWidth={1.1} strokeLinejoin="round" />
          <Path d={POINTING_HAND.knuckles} stroke="#1c1917" strokeWidth={1.1} strokeLinecap="round" fill="none" />
        </Svg>
      </AnimatedView>
    </AnimatedView>
  )
}

/** 발끝을 `left` · `top` 에 두고 가만히 선 대표 캐릭터 */
function Standing(props: { figure: TutorialFigure; left: number; top: number; flip: boolean }): React.JSX.Element {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: props.left - FIGURE_WIDTH / 2,
        top: props.top - FIGURE_HEIGHT,
        transformOrigin: 'bottom',
        transform: [{ scaleX: props.flip ? -FIGURE_SCALE : FIGURE_SCALE }, { scaleY: FIGURE_SCALE }],
      }}
    >
      <RepresentativeFigure
        name={props.figure.name}
        imageUrl={props.figure.imageUrl}
        motion={DEFAULT_FIGURE_MOTION}
        unavailable={false}
        active={false}
        ready={false}
        testIdPrefix="tutorial-figure"
      />
    </View>
  )
}

/** 한 글자씩 찍히는 설명. 아직 안 찍힌 글도 투명하게 두어 말풍선의 크기와 줄바꿈이 처음부터 그대로다. */
function TypedText({ text, types }: { text: string; types: boolean }): React.JSX.Element {
  const typed = useTypedText(text, types)
  return (
    <Text className="text-sm text-text" lineBreakStrategyIOS="hangul-word">
      {typed}
      <Text style={{ color: 'transparent' }}>{text.slice(typed.length)}</Text>
    </Text>
  )
}

interface BubbleProps {
  move: TutorialMove
  /** 단계의 순번과 수. 하나뿐이면 막대를 그리지 않는다 */
  step: number
  count: number
  /** 이 단계에 `다음` 을 누르는 동작이 있나. 같은 단계에서 말풍선의 높이가 바뀌지 않게 자리를 비워 둔다 */
  hasNext: boolean
  isLast: boolean
  flip: boolean
  types: boolean
}

function Bubble(props: BubbleProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { move, step, count } = props
  return (
    <View
      testID="tutorial-bubble"
      className="gap-1.5 rounded-[14px] bg-surface px-4 py-3.5"
      style={[vars(buildPopoverScopeVariables(definition)), { boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW) }]}
    >
      <PopoverCaret edge={props.flip ? 'right' : 'left'} bottom={53} />
      <View className="flex-row items-center justify-between gap-2">
        <Badge variant="muted">{move.label}</Badge>
        {/* 마지막 단계에는 넘어갈 단계가 없다. */}
        {step < count - 1 && (
          <Pressable testID="tutorial-skip" role="button" onPress={skipTutorialStep} hitSlop={12} className="shrink-0">
            <Text className="text-xs font-semibold text-text-muted">건너뛰기</Text>
          </Pressable>
        )}
      </View>
      <Text className="text-sm font-bold text-text" lineBreakStrategyIOS="hangul-word">
        {move.title}
      </Text>
      <TypedText key={move.text} text={keepParticles(move.text)} types={props.types} />
      {(count > 1 || props.hasNext) && (
        <View className="mt-1 flex-row items-end gap-3">
          <View className="flex-1 flex-row items-end gap-1" aria-hidden>
            {Array.from({ length: count }, (_, each) => (
              <View key={each} className="flex-1 gap-1">
                {each === step && (
                  <Text className="self-end text-xs font-semibold text-text-muted">
                    {move.turn}/{move.turns}
                  </Text>
                )}
                <View className={`h-1 rounded-full ${each <= step ? 'bg-primary' : 'bg-control-track'}`} />
              </View>
            ))}
          </View>
          {move.advance === 'look' && (
            <Pressable testID="tutorial-next" role="button" onPress={advanceTutorial} hitSlop={12}>
              <Text className="text-xs font-semibold text-primary-ink">{props.isLast ? '확인' : '다음'}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  )
}

/** 화면 맨 위 오른쪽의 `튜토리얼 종료하기` */
function Exit({ top, right }: { top: number; right: number }): React.JSX.Element {
  return (
    <Pressable
      testID="tutorial-exit"
      role="button"
      onPress={exitTutorial}
      className="justify-center px-4"
      style={{ position: 'absolute', top, right, height: TUTORIAL_EXIT_ROW }}
    >
      <Text className="text-sm font-semibold text-white">튜토리얼 종료하기</Text>
    </Pressable>
  )
}

function hasSheet(scene: DemoScene): boolean {
  return 'sheet' in scene && scene.sheet !== null
}

/** 시트가 이번 동작에서 처음 열리나. 튜토리얼이 시작할 때 이미 열려 있는 시트는 올라오지 않는다 */
function risesAt({ moves, index }: TutorialRun): boolean {
  const before = moves[index - 1]?.scene
  const { scene } = moves[index]!
  return before !== undefined && before.screen === scene.screen && hasSheet(scene) && !hasSheet(before)
}

interface Placed {
  /** 이 위치에 놓인 단계 */
  step: number
  /** 화면 가운데에 놓인 단계 시작에만 있다. 이어지는 동작이 설 위치 */
  near?: TutorialPlacement
  place: TutorialPlacement
  bubbleHeight: number
}

/** 바닥은 그대로 두고 말풍선의 높이만 바꾼 위치 */
function resized(before: Placed, bubbleHeight: number): Placed {
  if (before.bubbleHeight === bubbleHeight) return before
  const { bubble } = before.place
  return { ...before, bubbleHeight, place: { ...before.place, bubble: { ...bubble, top: bubble.top + before.bubbleHeight - bubbleHeight } } }
}

/** 말풍선과 캐릭터가 그 자리에 있으면 밝힌 곳과 손가락을 가리나 */
function covers({ place, bubbleHeight }: Placed, hole: AnchorRect): boolean {
  const { top, height } = tutorialGroupOf(place, bubbleHeight, FIGURE)
  return hole.top < top + height && top < hole.top + hole.height + FINGER_SIZE
}

/** 태블릿에서 말풍선과 캐릭터가 밝힌 곳과 손가락을 가리거나 밝힌 곳에서 멀리 떨어져 있나 */
function isAstray({ place, bubbleHeight }: Placed, hole: AnchorRect): boolean {
  const group = tutorialGroupOf(place, bubbleHeight, FIGURE)
  return distanceBetween(group, { ...hole, height: hole.height + FINGER_SIZE }) === 0 || distanceBetween(group, hole) > FAR_PX
}

/** 창 전체를 비켜 설 위치. 화면에 그럴 폭과 높이가 없으면 `null` 이다 */
function besideFrame(screen: TutorialScreen, frame: AnchorRect, bubbleHeight: number): TutorialPlacement | null {
  const place = placeTutorial(screen, frame, bubbleHeight, FIGURE.height)
  return distanceBetween(tutorialGroupOf(place, bubbleHeight, FIGURE), frame) === 0 ? null : place
}

export function TutorialLayer({ run }: { run: TutorialRun }): React.JSX.Element {
  const root = useRef<View>(null)
  const bubble = useRef<View>(null)
  const moves = !useReducedMotion()
  const insets = useSafeAreaInsets()
  const layout = useScreenLayout()
  const { edgeGapPx } = layout
  const isTablet = isTabletLayout(layout)
  const exitTop = useTopSafeAreaPx()
  const safeTop = exitTop + TUTORIAL_EXIT_ROW
  // 데모 화면의 머리 · 시트 · 창이 모두 이 값을 읽어 종료 줄 아래로 함께 내려간다.
  const demoInsets = useMemo(() => ({ ...insets, top: safeTop - edgeGapPx }), [insets, safeTop, edgeGapPx])
  const safeBottom = useBottomSafeAreaPx()
  const { definition } = useThemeAppearance()
  const figure = useTutorialFigure()
  const [size, setSize] = useState({ width: 0, height: 0 })
  const { height } = size
  // 상태 표시줄이 오른쪽에 서는 화면이 있다. 그 밑에 든 `건너뛰기` 는 보이지도 눌리지도 않는다.
  const width = size.width - insets.right
  const [placed, setPlaced] = useState<Placed | null>(null)
  const [surface] = useState<TutorialSurface<AppTutorialRect>>(() => ({
    measure: (anchor) => (root.current === null ? null : measureTutorialAnchor(anchor, root.current)),
    scroll: (anchor, visibleHeight) => scrollToTutorialAnchor(anchor, visibleHeight / 2),
  }))
  const target = useTutorialTarget(run, surface, { top: safeTop + 8, bottom: height - safeBottom - COVERED_BOTTOM })

  const move = target === null ? null : run.moves[target.index]!
  const hole = target === null ? null : holeOf(target.rect)

  // `onLayout` 으로 재면 앞 단계의 높이로 놓인 말풍선이 한 번 보였다가 옮겨 간다.
  useLayoutEffect(() => {
    if (target === null) return
    const { step, advance, isStart, anchor } = run.moves[target.index]!
    const plain = litOf(target.rect, run.moves.some((each) => each.step === step && each.advance === 'look'))
    const above = anchor === 'party-once' ? ONCE_MENU_ABOVE : 0
    const lit = { ...plain, top: plain.top - above, height: plain.height + above }
    const screen = { width, height, safeTop }
    const frame = isTablet ? target.rect.frame : undefined
    const fingerBelow = advance === 'press' ? tipOf(target.rect).top + FINGER_SIZE - FINGER_TIP.y - (target.rect.top + target.rect.height) : 0
    bubble.current?.measure((_x, _y, _width, bubbleHeight) =>
      setPlaced((before) => {
        // 같은 단계에서는 밝힌 곳을 가릴 때만 옮긴다. 글의 길이가 바뀌면 바닥을 그대로 두고 위로 늘인다.
        const kept = before !== null && before.step === step ? resized({ ...before, place: before.near ?? before.place, near: undefined }, bubbleHeight) : null
        const outside = frame === undefined ? null : besideFrame(screen, frame, bubbleHeight)
        const avoided = outside === null ? lit : frame!
        const moved = kept !== null && (isTablet ? isAstray(kept, avoided) : covers(kept, avoided))
        if (kept !== null && !isStart && kept.place.bubble.top >= safeTop && !moved) return kept
        const near = outside ?? placeTutorial(screen, lit, bubbleHeight, FIGURE.height, Math.max(0, fingerBelow))
        return isStart
          ? { step, bubbleHeight, place: placeTutorialCenter(screen, bubbleHeight), near }
          : { step, bubbleHeight, place: near }
      }),
    )
  }, [target, run.moves, width, height, safeTop, isTablet])

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      exitTutorial()
      return true
    })
    return () => subscription.remove()
  }, [])

  const guide = (): React.JSX.Element => {
    // 처음 가리킬 곳을 찾기 전에는 밝힐 데가 없어 데모 화면을 모두 어둡게 둔다.
    if (target === null || move === null || hole === null) return <View className="bg-scrim" style={StyleSheet.absoluteFill} />
    const steps = [...new Set(run.moves.map(({ step }) => step))]
    // 말풍선을 놓기 전에 높이를 재려면 폭은 맞아야 한다.
    const place = placed?.place ?? placeTutorial({ width, height, safeTop }, hole, 0, FIGURE.height)
    return (
      <>
        {move.isStart ? (
          <View className="bg-scrim" style={StyleSheet.absoluteFill} />
        ) : (
          <Light
            hole={hole}
            radius={radiusOf(move.anchor, hole)}
            // 바탕의 바깥 모서리는 둥글다. 대각선보다 짧으면 화면의 모서리가 덮이지 않는다.
            reach={Math.hypot(size.width, size.height)}
            index={target.index}
            moves={moves}
          />
        )}
        {move.advance === 'press' && target.index === run.index && (
          <Pressable
            testID="tutorial-press"
            role="button"
            aria-label="다음"
            onPress={pressTutorial}
            hitSlop={8}
            style={{ position: 'absolute', ...hole }}
          />
        )}
        {figure !== null && placed !== null && <Standing figure={figure} {...place.figure} flip={place.flip} />}
        <View ref={bubble} style={{ position: 'absolute', ...place.bubble, opacity: placed === null ? 0 : 1 }}>
          <Bubble
            move={move}
            step={steps.indexOf(move.step)}
            count={steps.length}
            hasNext={run.moves.some(({ step, advance }) => step === move.step && advance === 'look')}
            isLast={target.index === run.moves.length - 1}
            flip={place.flip}
            types={moves}
          />
        </View>
        {move.advance === 'press' ? <Finger rect={target.rect} moves={moves} /> : placed !== null && <Finger rect={nextOf(placed)} moves={moves} />}
      </>
    )
  }

  return (
    <View
      ref={root}
      testID="tutorial-layer"
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, { backgroundColor: definition.bg }]}
      onLayout={(event) => setSize(event.nativeEvent.layout)}
    >
      <SafeAreaInsetsContext.Provider value={demoInsets}>
        <TutorialDemo scene={run.moves[run.index]!.scene} rises={risesAt(run)} moves={moves} />
      </SafeAreaInsetsContext.Provider>
      {guide()}
      <Exit top={exitTop} right={insets.right} />
    </View>
  )
}
