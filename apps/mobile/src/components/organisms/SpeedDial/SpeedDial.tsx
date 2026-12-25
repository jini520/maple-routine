/**
 * 펼치는 ＋. 떠 있는 ＋ 하나가 받은 항목들을 같은 폭 알약으로 펴는 앱 공용 부품.
 *
 * 항목은 시트 **밖**에서 고른다. 시트는 어느 항목으로 열렸는지 모른 채 프롭으로 받은 것을 그린다.
 *
 * 지키는 것 셋.
 *
 * ① 반환 전체가 `<BottomBarOverlay>` 안이다. 화면 안에서 그리면 하단바가 그 위라 백드롭이 바를
 *    못 덮는다.
 * ② 접혀도 항목은 **마운트된 채** 남고 `disabled` 로만 막는다. `aria-hidden` 은 쓰지 말 것.
 *    RNTL 이 그 노드를 숨김으로 보고 쿼리에서 걷어내 테스트가 못 잡는다.
 * ③ 알약 폭은 모두 같고 가장 긴 글자에 맞춘다. 글자는 접혀 있어도 그려 두고 `onLayout` 으로 잰다.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type EasingFunction,
  type EasingFunctionFactory,
  type SharedValue,
} from 'react-native-reanimated'

import type { TutorialAnchor as TutorialAnchorName } from '@maple-routine/core/features/tutorial/steps'
import { pressTutorial } from '@maple-routine/core/features/tutorial/store'

import { BottomBarOverlay } from '../BottomBar/BottomBarOverlay'
import { useFabPlacement } from '../../../hooks/useFabPlacement'
import { TutorialAnchor } from '../../../lib/tutorial-anchor'
import { useThemeAppearance } from '../../../theme/context'
import type { ThemeDefinition } from '../../../types/theme'
import { IconBadge, PlusIcon, Text } from '../../atoms'
import { Fab } from '../../molecules/Fab/Fab'
import { OPEN_FAB_LABEL } from './fab-label'
import {
  DIAL_GAP_PX,
  DIAL_RISE_START_SCALE,
  FAB_OPEN_ROTATION_DEG,
  ICON_CIRCLE_PX,
  ICON_INSET_PX,
  LABEL_BOX_PX,
  PILL_HEIGHT_PX,
  PILL_ICON_SLOT_PX,
  chromeTiming,
  dialTiming,
  pillWidth,
  riseOffsetPx,
  type DialStep,
} from './speed-dial-motion'

/**
 * 애니메이션이 붙는 상자. `nativewind-interop` 의 `AnimatedView` 를 쓰지 않는다.
 *
 * 그쪽은 `cssInterop` 에 등록된 `Animated.View` 이고, 정적 스타일과 애니메이션 스타일을 한 배열로
 * 넘기면 정적 쪽이 사라진다. 그래서 이 파일의 애니메이션 상자들은 색까지 `style` 로 준다.
 */
const AnimatedBox = Animated.createAnimatedComponent(View)

/** 앱이 이미 쓰는 감속 커브(`BottomBar` 의 `EASE` 와 같은 가족) */
const EASE_OUT = Easing.bezier(0.32, 0.72, 0, 1)
/** 접힘은 가속만. 끝에서 머뭇거리면 접히는 중이 길어 보인다 */
const EASE_IN = Easing.bezier(0.4, 0, 1, 1)
/** 원이 솟을 때 살짝 넘쳤다 자리 잡는다 */
const EASE_SPRING = Easing.bezier(0.34, 1.42, 0.64, 1)

/** 0(접힘) ↔ 1(펼침) 하나로 그 요소의 값을 내는 진행률 */
function useStepProgress(
  step: DialStep,
  isOpen: boolean,
  openEasing: EasingFunction | EasingFunctionFactory,
): SharedValue<number> {
  const progress = useSharedValue(0)
  const { delayMs, durationMs } = step

  useEffect(() => {
    progress.value = withDelay(
      delayMs,
      withTiming(isOpen ? 1 : 0, { duration: durationMs, easing: isOpen ? openEasing : EASE_IN }),
    )
  }, [delayMs, durationMs, isOpen, openEasing, progress])

  return progress
}

type IconComponent = React.ComponentType<{ className?: string; strokeWidth?: number }>

/** ＋ 가 펴는 항목 하나 */
export interface SpeedDialAction {
  key: string
  /** 알약에 적는 이름 */
  label: string
  /** 이름 아래 한 줄. 없으면 이름만 */
  description?: string
  /** 스크린리더 이름. 없으면 `label` */
  accessibilityLabel?: string
  Icon: IconComponent
  /** 튜토리얼이 이 줄을 가리키는 이름 */
  tutorialAnchor?: TutorialAnchorName
  onSelect: () => void
}

interface DialPillProps {
  action: SpeedDialAction
  index: number
  count: number
  width: number
  isOpen: boolean
  reduceMotion: boolean
  definition: ThemeDefinition
  onMeasure: (key: string, width: number) => void
  onPress: () => void
}

function DialPill(props: DialPillProps): React.JSX.Element {
  const { action, definition, reduceMotion } = props
  const timing = dialTiming(props.index, props.count, props.isOpen, reduceMotion)
  const rise = useStepProgress(timing.rise, props.isOpen, EASE_SPRING)
  const expand = useStepProgress(timing.expand, props.isOpen, EASE_OUT)
  const label = useStepProgress(timing.label, props.isOpen, Easing.linear)
  const offset = riseOffsetPx(props.count - 1 - props.index)
  const width = props.width

  // 움직임을 줄이면 솟음 · 늘어남 없이 펼친 알약이 페이드로만 나타난다.
  const riseStyle = useAnimatedStyle(() => ({
    opacity: rise.value,
    transform: reduceMotion
      ? []
      : [
          { translateY: (1 - rise.value) * offset },
          { scale: DIAL_RISE_START_SCALE + rise.value * (1 - DIAL_RISE_START_SCALE) },
        ],
  }))
  const widthStyle = useAnimatedStyle(() => ({
    width: reduceMotion ? width : PILL_HEIGHT_PX + expand.value * (width - PILL_HEIGHT_PX),
  }))
  const labelStyle = useAnimatedStyle(() => ({ opacity: reduceMotion ? rise.value : label.value }))

  return (
    <Pressable
      testID={`speed-dial-row-${action.key}`}
      role="button"
      aria-label={action.accessibilityLabel ?? action.label}
      disabled={!props.isOpen}
      /*
       * 접혀 있으면 터치를 안 받는다. 접힌 줄은 마운트된 채 `opacity: 0` 일 뿐이라 그 자리가 그대로
       * 히트테스트에 걸린다. `disabled` 는 `onPress` 만 막고 터치를 통과시키지는 않는다.
       */
      pointerEvents={props.isOpen ? 'auto' : 'none'}
      onPress={props.onPress}
      className="items-end"
    >
      <AnimatedBox style={riseStyle}>
        <AnimatedBox
          testID={`speed-dial-pill-${action.key}`}
          style={[
            {
              height: PILL_HEIGHT_PX,
              borderRadius: PILL_HEIGHT_PX / 2,
              backgroundColor: definition.surface,
              overflow: 'hidden',
            },
            widthStyle,
          ]}
        >
          {/* 알약이 왼쪽으로 늘어나는 동안 원은 왼쪽 끝을 따라간다. */}
          <View
            testID={`speed-dial-icon-${action.key}`}
            style={{ position: 'absolute', left: ICON_INSET_PX, top: ICON_INSET_PX }}
          >
            <IconBadge icon={action.Icon} size={ICON_CIRCLE_PX} />
          </View>
          <AnimatedBox
            style={[
              { position: 'absolute', left: PILL_ICON_SLOT_PX, top: 0, bottom: 0, width: LABEL_BOX_PX, justifyContent: 'center' },
              labelStyle,
            ]}
          >
            <View
              testID={`speed-dial-label-${action.key}`}
              onLayout={(event) => props.onMeasure(action.key, event.nativeEvent.layout.width)}
              style={{ alignSelf: 'flex-start' }}
            >
              <Text className="text-sm font-semibold text-text" numberOfLines={1}>
                {action.label}
              </Text>
              {action.description !== undefined && (
                <Text testID={`speed-dial-description-${action.key}`} className="text-11 text-text-muted" numberOfLines={1}>
                  {action.description}
                </Text>
              )}
            </View>
          </AnimatedBox>
        </AnimatedBox>
      </AnimatedBox>
    </Pressable>
  )
}

export interface SpeedDialProps {
  /** 접혀 있을 때 ＋ 의 스크린리더 이름(`기록 추가` · `약속 추가`) */
  label: string
  /** 위에서 아래 순서. 마지막이 ＋ 에 가장 가깝다 */
  actions: readonly SpeedDialAction[]
  /** ＋ 와 함께 떠 있는 다른 원. 펼친 동안 스크림 아래로 간다 */
  beneath?: ReactNode
  /** 튜토리얼이 ＋ 를 가리키는 이름 */
  tutorialAnchor?: TutorialAnchorName
}

export function SpeedDial(props: SpeedDialProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const [labelWidths, setLabelWidths] = useState<Readonly<Record<string, number>>>({})
  const reduceMotion = useReducedMotion()
  const { definition } = useThemeAppearance()

  // 떠 있는 하단바 위에 앉는다. 화면 기준 `bottom: 0` 은 바 뒤라 거기 두면 반쯤 가린다.
  const dial = useFabPlacement()

  const chrome = chromeTiming(isOpen, reduceMotion)
  const scrim = useStepProgress(chrome.scrim, isOpen, Easing.linear)
  const fab = useStepProgress(chrome.fab, isOpen, EASE_SPRING)

  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }))
  const fabStyle = useAnimatedStyle(() => ({
    transform: reduceMotion ? [] : [{ rotate: `${fab.value * FAB_OPEN_ROTATION_DEG}deg` }],
  }))

  const width = pillWidth(Math.max(0, ...props.actions.map((action) => labelWidths[action.key] ?? 0)))

  function measure(key: string, measured: number): void {
    setLabelWidths((current) => (current[key] === measured ? current : { ...current, [key]: measured }))
  }

  function select(action: SpeedDialAction): void {
    setIsOpen(false)
    action.onSelect()
    if (action.tutorialAnchor !== undefined) pressTutorial(action.tutorialAnchor)
  }

  function pressFab(): void {
    const guided = props.tutorialAnchor !== undefined && pressTutorial(props.tutorialAnchor)
    setIsOpen((open) => guided || !open)
  }

  return (
    <BottomBarOverlay>
      {props.beneath}
      {/* 스크림은 접혀 있을 때 터치를 안 먹는다. 먹으면 판이 닫힌 채로 뒤 화면을 덮는다. */}
      <AnimatedBox
        testID="speed-dial-scrim"
        pointerEvents={isOpen ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFill, { backgroundColor: definition.scrim }, scrimStyle]}
      >
        {/* 접근성 트리에서 뺀다. 닫는 방법을 이름으로 알리는 것은 ＋ 가 맡고, 배경까지 닫기라고 하면
            같은 이름이 둘이 되어 스크린리더에도 테스트의 이름 조회에도 모호해진다. */}
        <Pressable
          testID="speed-dial-scrim-button"
          accessible={false}
          onPress={() => setIsOpen(false)}
          style={StyleSheet.absoluteFill}
        />
      </AnimatedBox>

      <View
        testID="speed-dial-actions"
        // 줄 사이의 빈 자리와 오른쪽 여백도 이 상자의 넓이다. 상자가 터치를 먹으면 뒤 화면이 안 눌린다.
        pointerEvents="box-none"
        style={{ bottom: dial.bottomPx, right: dial.rightPx, gap: DIAL_GAP_PX }}
        className="absolute items-end"
      >
        {props.actions.map((action, index) => (
          <TutorialAnchor key={action.key} name={action.tutorialAnchor ?? null} pointerEvents="box-none">
            <DialPill
              action={action}
              index={index}
              count={props.actions.length}
              width={width}
              isOpen={isOpen}
              reduceMotion={reduceMotion}
              definition={definition}
              onMeasure={measure}
              onPress={() => select(action)}
            />
          </TutorialAnchor>
        ))}
        <TutorialAnchor name={props.tutorialAnchor ?? null}>
          <Fab
            elevationTestID="speed-dial-fab-elevation"
            // 이름이 상태를 든다. 그림은 하나이고 각도만 다르므로 스크린리더에는 안 들린다.
            label={isOpen ? OPEN_FAB_LABEL : props.label}
            onPress={pressFab}
          >
            <AnimatedBox style={fabStyle}>
              <PlusIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
            </AnimatedBox>
          </Fab>
        </TutorialAnchor>
      </View>
    </BottomBarOverlay>
  )
}
