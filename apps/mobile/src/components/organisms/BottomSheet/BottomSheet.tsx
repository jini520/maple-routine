/**
 * 화면 하단에서 올라오는 떠 있는 시트. `@gorhom/bottom-sheet` 을 감싼 껍데기.
 *
 * 여는 법은 조건부 마운트. 마운트하면 열리고 `onClose` 를 받아 언마운트하면 닫힌다. `onClose` 는
 * 이탈 애니메이션이 끝난 뒤에 온다. 스크림을 누르거나 아래로 끌거나 안드로이드 뒤로 가기를 눌러도 닫힌다.
 *
 * 상단 시트를 위아래로 뒤집은 모양이다. 화면 옆 · 아래에서 떨어져 떠 있고 네 모서리가 둥글며, 끌기도 같은 규칙이다.
 * 높이는 내용이 정하고 상단 안전영역 바로 아래가 상한이다. 시트는 키보드를 안 본다. 폭은 448 을 넘지 않는다.
 * 스크롤은 이 껍데기가 갖는다.
 *
 * `header` 와 `footer` 를 주면 그 둘은 스크롤 밖에 고정된다. 라이브러리가 시트 키를 스크롤
 * **내용** 높이로 정하므로 둘의 높이만큼을 스크롤 내용의 여백이 비워 준다. 그래서 바닥 줄을
 * 세워도 구르는 칸만 그 높이만큼 짧아지고, 그 줄은 언제나 보인다.
 *
 * 전제로 앱 셸에 `BottomSheetModalProvider` 와 `GestureHandlerRootView` 가 있어야 뜬다.
 *
 * @example
 * {열림 ? <BottomSheet label="수입 기록" onClose={() => setState(null)}>{내용}</BottomSheet> : null}
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BackHandler, Platform, Pressable, View } from 'react-native'
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  BottomSheetModal,
  BottomSheetScrollView,
  useBottomSheetInternal,
  useBottomSheetTimingConfigs,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet'

import { vars } from 'nativewind'

import { BlurView } from 'expo-blur'

import { useBlurTint, useThemeAppearance } from '../../../theme/context'
import { buildSheetScopeVariables } from '../../../theme/theme-vars'

import { useInDemo } from '../../../lib/demo-stage'
import { LinearGradient } from '../../../lib/nativewind-interop'
import { useOpenOverlay } from '../../../lib/open-overlays'
import { useScreenLayout } from '../../../lib/screen-layout'
import { TutorialScroller } from '../../../lib/tutorial-anchor-registry'
import { nextScrimOpacity } from './scrim-opacity'
import { useStepDissolve } from './step-dissolve'
import { floatingLayerHeight, SHEET_SIDE_GAP_PX, SHEET_RADIUS, sheetShape } from './bottom-sheet-drag'
import { sheetDragHandlers, type FixedRows } from './sheet-drag-handlers'
import { screenCornerRadius } from '@maple-routine/core/native/screen-corners'
import { SheetFooterInset } from './sheet-footer-inset'
import { HANDLE_HEIGHT, sheetMaxWidthPx } from './sheet-metrics'
import { StillSheet } from './StillSheet'

/**
 * 시트가 위로 갈 수 있는 끝. **상단 안전영역 바로 아래까지**다(사용자 지정 2026-09-24).
 *
 * 전에는 화면 높이의 0.82 였다. 비율은 화면이 높을 때는 남는 18% 가 숨돌림이 되지만, 화면이
 * 낮아지면 **그 18% 가 내용에서 먼저 깎인다.** 360×640dp 에서 0.82 는 525dp 이고 그중 저장 줄과
 * 머리를 빼면 스크롤에 남는 것이 400dp 안팎이다. 같은 화면에서 안전영역만 피하면 609dp 라
 * 84dp 가 돌아온다.
 *
 * 화면 높이에 비례하지 않는 것이 요점이다. 피해야 하는 것은 **노치와 상태바**이지 화면의 몇
 * 퍼센트가 아니다. 시트가 떠 있으므로 아래 간격도 뺀다.
 */
function maxSheetHeight(frameHeight: number, topInset: number, bottomGap: number): number {
  return frameHeight - topInset - bottomGap
}
/**
 * 끄는 동안 바탕과 내용을 함께 옮기는 층. `Animated.View` 에 정적 스타일을 섞으면 NativeWind 가 정적 쪽을 버려서
 * `View` 를 감싸 만든다.
 */
const DragLayer = Animated.createAnimatedComponent(View)
/**
 * 단계가 갈려 자리를 옮기는 시간.
 *
 * 키보드에 맞추던 시절의 250ms 를 그대로 쓰면 시트가 휙 바뀐다(사용자 지적). 그 아래로
 * 내려가지 않는 것이 이 값의 하한이다. 곡선은 `exp` 가 아니라 `cubic` 이다. `exp` 는 진행도를
 * 앞쪽에 몰아 툭 하고 끝난다.
 */
const MOVE_MS = 380
/**
 * 겹치는 층의 순서. 같은 자리에 포개져 서므로 이 수가 무엇이 위인지를 정한다.
 *
 * 핸들이 맨 위다. 머리가 핸들 자리를 덮는 데다 뒤에 그려져서, 층이 같으면 핸들이 안 보인다.
 */
const HEADER_LAYER = 1
/** 바닥 줄 층. 머리보다 위다 - 짧은 시트에서 둘이 만나면 바닥 줄이 이긴다. */
const FOOTER_LAYER = 2

/**
 * 구르는 자리가 머리 · 바닥 줄과 만나는 곳의 페이드 길이.
 *
 * 스크롤 내용이 고정된 줄 밑으로 **선명한 채로 사라지면** 잘린 것처럼 보인다. 옅어지며 들어가면
 * 그 밑에 더 있다는 것이 읽힌다. 16 은 한 줄 높이보다 작아서 내용을 가리지 않으면서도 경계가
 * 뚜렷하지 않을 만큼이다.
 *
 * 화면 셸(`ScreenScroll`)은 같은 일을 **마스크**로 한다 - 거기는 뒤에 테마 배경 이미지가 있어 덮으면 띠가
 * 남는다. 시트는 바탕이 불투명하므로 같은 색으로 덮는 것이 결과가 같고, 마스킹이 시트의 동적
 * 높이 계산을 건드리지 않는다.
 */
const FADE_PX = 16

/** 같은 색의 알파 0. 시트 바탕이 8자리로 올 수도 있어 앞 7자리만 쓴다. */
function fadedOut(color: string): string {
  return `${color.slice(0, 7)}00`
}
const HANDLE_LAYER = 3
/** 갈아 드는 흐림. 머리도 함께 흐려져야 하므로 둘보다 위다. */
const VEIL_LAYER = 4

/**
 * 머리가 **재기 전에 잡아 두는 키**. 첫 프레임에 0 으로 두면 안 된다.
 *
 * 라이브러리는 시트의 키를 스크롤 **내용**에서 재는데, 그 내용의 여백이 이 값들에서 나온다.
 * 0 으로 시작하면 시트가 **두 번 움직인다**. 먼저 그만큼 작아졌다가, 잰 값이 도착하면 다시
 * 커진다. 화면에서는 내용과 버튼이 따로 노는 것으로 보인다(사용자 지적, 60fps 프레임에서 확인).
 *
 * 잰 값이 오면 그것으로 갈아탄다. 여기 값은 **첫 프레임 한 번만** 쓰인다.
 */
const HEADER_GUESS = HANDLE_HEIGHT + 8 + 28
/**
 * 바닥 줄의 첫 프레임 추정 높이. 재기 전에도 스크롤이 그만큼을 비워 둬야 마지막 줄이 안 가린다.
 *
 * 버튼 44 + 위 여백 12 + 아래 여백 16. 인셋은 줄이 자기 안에서 지므로 여기 없다.
 */
const FOOTER_GUESS = 44 + 12 + 16

/** 가장 짙을 때의 흐림. `BlurView` 의 세기는 1~100 이다. */
const STEP_BLUR = 72
/**
 * 얹힌 흐림이 걷히는 데 걸리는 시간.
 *
 * **시트가 옮겨 앉는 시간(`MOVE_MS`)과 별개다.** 이 값만 줄이면 흐림이 먼저 걷히고 시트는
 * 제 속도로 앉는다(사용자 지시).
 *
 * 아래로는 한계가 있다. 흐림은 움직임이 아니라 되찾는 초점이라, 너무 짧으면 깜빡인 것으로만
 * 읽히고 무엇이 흐려졌었는지가 안 남는다.
 */
const STEP_MS = 300

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
const AnimatedVeil = Animated.createAnimatedComponent(BlurView)

/**
 * 시트 뒤를 덮고 누르면 닫는 스크림. 페이드까지 직접 보간하는 부품.
 *
 * 라이브러리 `BottomSheetBackdrop` 을 안 쓴다. 스냅 포인트가 하나뿐인 이 배치에서는 그쪽 보간
 * 구간이 퇴화해 불투명도가 0 으로 굳는다. 인덱스가 -1(닫힘)과 0(열림) 둘뿐이라 `index + 1` 을
 * 0~1 로 자르면 같은 그림이 나온다.
 *
 * 다만 그 인덱스를 **그대로 받지는 않는다**. 짙기는 `scrim-opacity` 의 규칙을 거친다.
 */
function SheetScrim(props: {
  animatedIndex: SharedValue<number>
  animatedPosition: SharedValue<number>
  style: BottomSheetBackdropProps['style']
  color: string
  onPress: () => void
}): React.JSX.Element {
  /** 지금 그리고 있는 짙기. 다음 프레임이 이것과 견줘 옅어질지 정한다. */
  const shown = useSharedValue(0)
  /** 직전 프레임의 시트 자리. 시트가 내려갔나를 이것으로 본다. */
  const lastPosition = useSharedValue(Number.POSITIVE_INFINITY)

  const animatedStyle = useAnimatedStyle(() => {
    const position = props.animatedPosition.get()
    const opacity = nextScrimOpacity(
      props.animatedIndex.get(),
      position,
      shown.get(),
      lastPosition.get(),
    )
    shown.set(opacity)
    lastPosition.set(position)
    return { opacity }
  })

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel="닫기"
      onPress={props.onPress}
      style={[props.style, { backgroundColor: props.color }, animatedStyle]}
    />
  )
}

export interface BottomSheetProps {
  onClose: () => void
  /**
   * 스크림 탭 · 끌어 내리기 · 안드로이드 뒤로 가기로 닫히지 않게 한다. 저장이 서버 답을 기다리는 동안 켠다.
   *
   * 그사이 닫히면 실패했을 때 입력이 사라지고, 늦게 끝난 저장의 닫기가 그사이 새로 연 시트를 닫는다.
   */
  closeDisabled?: boolean
  children: ReactNode
  /**
   * 스크린리더가 읽는 시트 이름. 화면에는 안 나온다.
   *
   * 기본값이 없다. 주면 다음 시트가 그것을 물려받아, 껍데기가 이름을 하나로 갖고 있던 자리로
   * 돌아온다. 시트 넷이 전부 `드롭 아이템 기록` 으로 읽히던 상태였다.
   */
  label: string
  testId?: string
  /**
   * 바뀌면 스크롤을 맨 위로 되돌리는 키. 시트 안에서 내용이 통째로 갈리는 자리에 쓴다(지출 시트의
   * 분류 전환). 안 넘기면 아무 일도 안 한다.
   */
  resetScrollKey?: string | number
  /**
   * 스크롤 위에 고정되는 줄. 제목과 날짜가 여기 산다. 시트 모서리와 같게 둥글다.
   */
  header?: ReactNode
  /** 스크롤 밖 시트 바닥에 고정되는 줄. 저장 버튼이 여기 산다. */
  footer?: ReactNode
  /**
   * 지금 어느 단계인가. 이 값이 바뀌면 **시트 전체가 흐려졌다 돌아온다**.
   *
   * 머리·내용·바닥 줄이 한꺼번에 갈리므로 내용만 갈아 드는 것으로는 제목이 튄다. 안 주면
   * 아무 일도 안 한다.
   */
  stepKey?: string
  /**
   * 시트 높이의 하한. 화면 높이에 대한 비율(0.65 = 65%)이다. 안 주면 내용 높이 그대로다.
   *
   * 내용이 자라는 단계(보스 추가의 선택 줄)에서 시트가 들쭉날쭉 크지 않게 처음부터 넉넉히 연다.
   */
  minHeightRatio?: number
}

/**
 * 갈아 드는 한 겹. iOS 는 **흐림**, 안드로이드는 **시트색 덮기**다.
 *
 * 안드로이드가 다른 길인 것은 `expo-blur` 가 흐릴 대상을 한 박자 뒤에 잡기 때문이다. 층이 붙는
 * 첫 프레임에는 대상이 없어 흐림 방식이 `none` 으로 떨어지고, 그 자리에서 tint 가 **배경색**으로
 * 칠해진다(라이트 재질은 `#F9F9F9`). 다음 프레임에 대상이 도착하면 배경이 투명해지고 흐림이
 * 켜진다. 단계마다 층을 새로 세우니 전환마다 흰 칠 한두 장이 끼고, 갈아타는 그 지점이
 * **깜빡임**으로 보인다(사용자 보고 2026-09-25, 실기기).
 *
 * 그래서 안드로이드는 흐리지 않고 **시트 표면색으로 덮었다 걷는다.** 칠하는 것이 하나뿐이라
 * 갈아타는 지점이 없다. 덮는 목적(단계가 갈리는 장면을 가린다)은 그대로 이룬다.
 *
 * **흐림이 짙어진 뒤에 마운트된다.** 리애니메이티드는 `useAnimatedProps` 를 처음 부른 그 순간의
 * 값을 첫 프레임에 쓰고(`initial.value`), 그 값이 인라인 프롭보다 세다. 그래서 이 훅이 시트에
 * 살면 흐림 층이 붙는 첫 프레임이 세기 0 으로 그려져 **새 화면이 또렷하게 한 장 번쩍인다**
 * (60fps 녹화에서 확인). 층과 훅을 함께 여기 두면 훅의 첫 호출이 곧 마운트라, 그때 이미 1 인
 * 값을 첫 프레임이 받는다.
 */
function StepVeil(props: { onDone: () => void; surface: string; bottomRadius: number }): React.JSX.Element {
  /**
   * 재질은 **앱 테마가 고른다**. 기본값 `'default'` 는 OS 외형을 따라가 다크 OS 에서 검게 깔린다
   * (라이트 테마 시트가 통째로 어두워졌다).
   */
  const tint = useBlurTint()
  /**
   * 1 로 시작해 0 으로 걷힌다.
   *
   * **여기서 만드는 것이 계약이다.** 리애니메이티드는 `useAnimatedProps` 를 처음 부른 그 순간의
   * 값을 첫 프레임에 쓰고(`initial.value`), 그 값이 인라인 프롭보다 세다. 값이 시트에 살면 흐림
   * 층이 붙는 첫 프레임을 세기 0 으로 그려 **새 화면이 또렷하게 한 장 번쩍인다**(60fps 녹화에서
   * 확인). 값과 층이 함께 여기 있으면 그 첫 프레임이 이미 1 이다.
   */
  const progress = useSharedValue(1)
  const veil = useAnimatedProps(() => ({ intensity: STEP_BLUR * progress.get() }))
  /**
   * 안드로이드가 쓰는 것. 같은 `progress` 를 불투명도로 읽는다.
   *
   * 색이 여기 함께 있는 것은 리애니메이티드가 **애니메이션 스타일로 `style` 을 통째로 갈아
   * 끼우기** 때문이다. 밖에 두면 그 배열이 덮여 색이 사라진다.
   */
  const wash = useAnimatedStyle(() => ({ opacity: progress.get(), backgroundColor: props.surface }))

  const { onDone } = props
  useEffect(() => {
    progress.set(
      withTiming(0, { duration: STEP_MS, easing: Easing.out(Easing.cubic) }, (finished) => {
        // 중간에 갈아탔으면 층이 통째로 새로 서므로 여기서 걷었다고 말하지 않는다.
        if (finished === true) runOnJS(onDone)()
      }),
    )
  }, [progress, onDone])

  return (
    <View
      testID="bottom-sheet-veil"
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      /*
        **시트와 같은 모서리로 자른다.** 흐림 층은 네모라 그냥 얹으면 둥근 모서리 자리에
        각진 모서리가 생겼다 사라진다(사용자 지적). 자르는 것은 바깥 상자가 한다.
        `BlurView` 자신에게 반경을 주면 iOS 의 시각 효과 뷰가 그것을 안 따른다.
      */
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: VEIL_LAYER,
        ...sheetCorners(props.bottomRadius),
        overflow: 'hidden',
      }}
    >
      {Platform.OS === 'android' ? (
        <Animated.View
          testID="bottom-sheet-veil-wash"
          style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, wash]}
        />
      ) : (
        <AnimatedVeil
          testID="bottom-sheet-veil-blur"
          animatedProps={veil}
          // 색을 따로 안 얹는다. 시트 표면 위라 얹으면 바탕이 함께 물든다.
          tint={tint}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      )}
    </View>
  )
}

/**
 * 시트 네 모서리. 위는 28, 아래는 화면 곡률과 동심원인 반경이다. 바탕 · 내용 · 흐림 층이 같은 값을 써야 덧댄 판으로 안 보인다.
 */
function sheetCorners(bottomRadius: number) {
  return {
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    borderBottomLeftRadius: bottomRadius,
    borderBottomRightRadius: bottomRadius,
  }
}

/** 바탕 · 내용 층이 함께 쓰는 값. 옆 간격 · 아래 모서리와 끄는 동안 따라간 거리다. */
interface FloatingLayer {
  sideGap: number
  /** 오른쪽 레일 폭. 시트 몸통은 콘텐츠 폭 안에 서고, 스크림만 레일까지 덮는다. */
  railWidthPx: number
  bottomRadius: number
  dragX: SharedValue<number>
  dragY: SharedValue<number>
}

/**
 * 떠 있는 시트의 층 스타일. 끄는 동안 함께 움직이고, 내용 높이가 바뀌는 동안에는 바닥을 떠 있는 자리에 붙든다.
 *
 * @param fill 내용 층이면 참. 흐름 안에서 몸통을 채운다. 바탕은 절대 배치다
 */
function useFloatingLayerStyle(layer: FloatingLayer, fill: boolean) {
  const { animatedAnimationState, animatedLayoutState, animatedPosition } = useBottomSheetInternal()
  const { sideGap, dragX, dragY } = layer
  const rightGap = sideGap + layer.railWidthPx
  return useAnimatedStyle(() => {
    const height = floatingLayerHeight(
      animatedAnimationState.get(),
      animatedLayoutState.get().containerHeight,
      animatedPosition.get(),
    )
    const transform = [{ translateX: dragX.get() }, { translateY: dragY.get() }]
    if (fill) {
      return height === null
        ? { flex: 1, marginLeft: sideGap, marginRight: rightGap, transform }
        : { flex: 0, height, marginLeft: sideGap, marginRight: rightGap, transform }
    }
    return height === null
      ? { position: 'absolute', top: 0, bottom: 0, left: sideGap, right: rightGap, transform }
      : { position: 'absolute', top: 0, height, left: sideGap, right: rightGap, transform }
  })
}

/** 시트 바탕. 라이브러리 몸통이 아니라 이 층이 옆 간격 · 모서리 · 색을 진다. */
function SheetBackground(props: { layer: FloatingLayer; color: string }): React.JSX.Element {
  const style = useFloatingLayerStyle(props.layer, false)
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}>
      <DragLayer style={style}>
        <View style={{ flex: 1, backgroundColor: props.color, ...sheetCorners(props.layer.bottomRadius) }} />
      </DragLayer>
    </View>
  )
}

/**
 * 시트 내용 층. 시트 모양으로 자른다. 붙드는 동안 내용 상자보다 짧거나 길어지는데, 자르지 않으면 넘친 내용이 둥근 바닥
 * 밖으로 보인다.
 */
function SheetLayer(props: { layer: FloatingLayer; children: ReactNode }): React.JSX.Element {
  const style = useFloatingLayerStyle(props.layer, true)
  return (
    <DragLayer testID="bottom-sheet-body" style={style}>
      <View style={{ flex: 1, overflow: 'hidden', ...sheetCorners(props.layer.bottomRadius) }}>{props.children}</View>
    </DragLayer>
  )
}

/** 데모 화면에서는 앱 셸이 아니라 그 자리에 그린다 */
export function BottomSheet(props: BottomSheetProps): React.JSX.Element {
  return useInDemo() ? <StillSheet {...props} /> : <FloatingSheet {...props} />
}

function FloatingSheet(props: BottomSheetProps): React.JSX.Element {
  const ref = useRef<BottomSheetModal>(null)
  const step = useStepDissolve(props.stepKey)
  const move = useBottomSheetTimingConfigs({ duration: MOVE_MS, easing: Easing.out(Easing.cubic) })
  const scrollRef = useRef<{ scrollTo?: (options: { y: number; animated: boolean }) => void }>(null)
  const insets = useSafeAreaInsets()
  const frame = useSafeAreaFrame()
  const { definition } = useThemeAppearance()
  /** 시트 안에서만 표면 계열을 한 칸 올린 변수 묶음. 껍데기 색과 내용 스코프가 여기서 함께 나온다. */
  const sheetScope = buildSheetScopeVariables(definition)
  const sheetSurface = sheetScope['--color-bg']!
  /** 화면 반경은 실행 중에 안 바뀐다. 안드로이드는 창이 붙은 뒤에 읽혀야 해서 모듈 최상위가 아니라 열 때 한 번 읽는다. */
  const [screenRadius] = useState(() => screenCornerRadius())
  const { bottomGap, bottomRadius, bottomPadding, contentPadding, buttonGap } = useMemo(
    () => sheetShape(screenRadius, insets.bottom),
    [screenRadius, insets.bottom],
  )
  /**
   * 시트와 화면 옆 사이. 넓은 화면은 폭이 `sheetMaxWidthPx` 를 넘지 않게 더 띄운다.
   *
   * 라이브러리 몸통에는 못 준다. 몸통의 `Animated.View` 에서 NativeWind 가 넘겨준 정적 스타일을 버려 실기기에서 안 먹었다.
   * 그래서 바탕과 내용 두 층에 같은 값을 준다.
   */
  const layout = useScreenLayout()
  const { railWidthPx, edgeGapPx } = layout
  const sideGap = Math.max(SHEET_SIDE_GAP_PX, (frame.width - railWidthPx - sheetMaxWidthPx(layout)) / 2)

  /** 끄는 동안 시트가 좌우 · 위로 따라간 거리. 바탕과 내용이 같은 값으로 움직인다. */
  const dragX = useSharedValue(0)
  const dragY = useSharedValue(0)
  /** 머리 · 바닥 줄의 높이. 끌기가 스크롤 밖에서 시작했는지를 처리기가 이것으로 가른다. */
  const fixedRows = useSharedValue<FixedRows>({ top: 0, bottom: 0 })
  /**
   * 라이브러리의 기본 끌기 처리 위에 끈 거리를 받는 몫을 얹는다. 라이브러리가 몸통 위치를 `transform` 으로 덮어써서
   * 시트를 바깥에서 옮길 수 없기 때문이다. 처리기가 렌더마다 새것이면 제스처가 다시 만들어지므로 한 번만 만든다.
   */
  const gestureEventsHandlersHook = useMemo(
    () => sheetDragHandlers(dragX, dragY, fixedRows),
    [dragX, dragY, fixedRows],
  )

  /** 고정된 머리가 차지한 높이. 흐름 밖이라 스크롤 내용의 `paddingTop` 이 이만큼을 되돌려 준다. */
  const [headerHeight, setHeaderHeight] = useState(0)
  const [footerHeight, setFooterHeight] = useState(0)
  const fixedTop = props.header === undefined ? 0 : headerHeight > 0 ? headerHeight : HEADER_GUESS
  const fixedBottom = props.footer === undefined ? 0 : footerHeight > 0 ? footerHeight : FOOTER_GUESS
  useEffect(() => {
    fixedRows.set({ top: fixedTop, bottom: fixedBottom })
  }, [fixedRows, fixedTop, fixedBottom])
  /**
   * 구르는 자리의 위아래에 **가려진 내용이 있나**. 페이드는 그때만 뜬다.
   *
   * 늘 그려 두면 안 구르는 시트에서도 위아래 끝의 내용이 옅어져, 가릴 것이 없는데 가린 것처럼
   * 보인다(사용자 지적). 내용이 상한에 안 닿으면 둘 다 거짓이라 페이드가 하나도 안 선다.
   */
  const [hiddenAbove, setHiddenAbove] = useState(false)
  const [hiddenBelow, setHiddenBelow] = useState(false)
  /**
   * 구르는 자리와 그 안 내용의 키. **ref 다.**
   *
   * 둘은 같은 배치에서 잇따라 도착한다(`onLayout` 다음에 `onContentSizeChange`). state 로 두면
   * 뒤에 오는 쪽이 앞의 값을 아직 못 봐서 판정이 한 번 틀린다.
   */
  const viewportRef = useRef(0)
  const contentRef = useRef(0)

  /** 아래에 더 있나. 두 키 중 무엇이 도착하든 같은 답을 낸다. */
  function syncHiddenBelow(): void {
    setHiddenBelow(contentRef.current > viewportRef.current + 1)
  }

  useEffect(() => {
    scrollRef.current?.scrollTo?.({ y: 0, animated: false })
  }, [props.resetScrollKey])

  // 마운트가 곧 열림이다.
  useEffect(() => {
    ref.current?.present()
  }, [])
  // 열려 있는 동안의 토스트는 화면 위쪽에 선다. 하단 바 위의 토스트는 시트보다 뒤에 그려진다.
  useOpenOverlay('sheet')

  /**
   * 안드로이드 뒤로 가기 처리기. 스크림 탭과 같은 닫기.
   *
   * `true` 를 돌려 뒤로 가기를 여기서 끊는다. 안 끊으면 시트 아래 페이지가 닫히고 시트는 페이지와 함께 사라진다.
   */
  const closeDisabled = props.closeDisabled === true
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!closeDisabled) ref.current?.dismiss()
      return true
    })
    return () => subscription.remove()
  }, [closeDisabled])

  /**
   * 시트 바탕. 기본 바탕을 그대로 쓰되 끄는 동안 내용과 함께 움직인다.
   *
   * 라이브러리는 바탕에 `transform` 을 직접 못 주게 타입으로 막아 뒀다(`backgroundStyle`).
   * 바탕 부품을 갈아 끼우는 것이 그 규칙 안에서 같은 일을 하는 길이다.
   */
  const renderBackground = useCallback(
    // 라이브러리가 주는 바탕 스타일은 몸통을 꽉 채우는 절대 배치라 쓰지 않는다. 바닥을 붙들 때 높이를 직접 정해야 해서다.
    () => (
      <SheetBackground
        layer={{ sideGap, railWidthPx, bottomRadius, dragX, dragY }}
        color={buildSheetScopeVariables(definition)['--color-bg']!}
      />
    ),
    [sideGap, railWidthPx, bottomRadius, dragX, dragY, definition],
  )

  const renderBackdrop = useCallback(
    (backdropProps: BottomSheetBackdropProps) => (
      <SheetScrim
        animatedIndex={backdropProps.animatedIndex}
        animatedPosition={backdropProps.animatedPosition}
        style={backdropProps.style}
        color={definition.scrim}
        onPress={() => {
          if (!closeDisabled) ref.current?.dismiss()
        }}
      />
    ),
    [definition.scrim, closeDisabled],
  )

  return (
    <BottomSheetModal
      ref={ref}
      handleComponent={null}
      onDismiss={props.onClose}
      enablePanDownToClose={!closeDisabled}
      enableDynamicSizing
      // `adjustResize` 로 바꾸지 말 것. 이 앱은 edge-to-edge 라 키보드가 떠도 창이 안 줄어드는데,
      // 그 값을 받으면 라이브러리가 OS 가 이미 올린 줄 알고 보정을 0 으로 두고 빠져나간다.
      /*
        끌어올림 저항을 0 으로 둔다. 두 가지가 함께 걸린다.

        ① 라이브러리는 시트 아래에 저항용 여유를 패딩으로 깔아 두는데, 그 값이 **시트가 선
        자리를 재료로 쓴다**. 그래서 시트가 미끄러지는 동안 내용 상자의 목표 높이가 매 프레임
        바뀌고, 그 상자의 애니메이션이 매번 다시 시작돼 시트보다 느리게 자란다. 상자 바닥에 선
        저장 줄이 열릴 때 위로 뛰었다가 가라앉는 것이 그것이다. 0 이면 목표가 고정이라 상자와
        시트가 같은 곡선으로 움직여 저장 줄이 화면 바닥에 붙은 채로 올라온다.

        ② 저항이 0 이면 위로 끌어도 안 늘어난다. 스냅 포인트가 하나뿐인 시트라 늘어날 자리가
        애초에 없다. 아래로 끌어 닫는 길은 그대로다.
      */
      overDragResistanceFactor={0}
      // 오른쪽 레일 화면은 위쪽 인셋이 0 이라 위 여백(`edgeGapPx`)을 더해야 핸들이 화면 위 끝에 붙지 않는다.
      maxDynamicContentSize={maxSheetHeight(frame.height, insets.top + edgeGapPx, bottomGap)}
      // 떠 있는 시트. 아래 간격은 하단 안전영역이고 옆 간격보다 작지 않다.
      detached
      bottomInset={bottomGap}
      gestureEventsHandlersHook={gestureEventsHandlersHook}
      animationConfigs={move}
      backdropComponent={renderBackdrop}
      backgroundComponent={renderBackground}
      accessibilityLabel={props.label}
      backgroundStyle={{ backgroundColor: sheetSurface, ...sheetCorners(bottomRadius) }}
    >
      <SheetLayer layer={{ sideGap, railWidthPx, bottomRadius, dragX, dragY }}>
      {/*
        그랩 핸들. 라이브러리 기본 핸들도 `handleComponent` 슬롯도 안 그려져서 첫 자식으로 직접 놓는다.
        핸들 자체는 그림이다. 핸들 자리를 잡은 끌기는 그 밑의 머리가 받고, 처리기가 머리에서 시작한 끌기를 핸들 끌기로 넘긴다.

        흐름에서 빼 놓을 것(`position: absolute`). `handleComponent={null}` 이라 라이브러리는 핸들
        높이를 0 으로 보고 스크롤 내용만 재는데, 흐름 안에 두면 그 위에 24pt 가 더 얹혀 딱 그만큼
        넘친다. 뺀 몫은 아래 `paddingTop` 이 되돌려 준다.

        층은 셋 중 맨 위다. 머리도 같은 자리를 절대 배치로 덮는데, 그쪽이 뒤에 그려지므로 층이
        같으면 핸들이 머리 밑에 깔려 안 보인다.
      */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: HANDLE_HEIGHT,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: HANDLE_LAYER,
        }}
      >
        <View
          testID="bottom-sheet-handle"
          // 상단 시트의 핸들과 같은 모양이다.
          style={{ height: 5, width: 36, borderRadius: 2.5, backgroundColor: definition.textDisabled }}
        />
      </View>

      {props.header !== undefined && (
        // (`&& ( … )` 안은 JS 표현식 자리라 `{/* */}` 이 아니라 `//` 다.)
        <View
          testID="bottom-sheet-header"
          onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
          style={{
            position: 'absolute',
            // 핸들 띠까지 덮는다. 아래에서 시작하면 그 위로 스크롤 내용이 비쳐 보인다.
            top: 0,
            left: 0,
            right: 0,
            zIndex: HEADER_LAYER,
            backgroundColor: sheetSurface,
            // 시트 모서리와 같은 값. 다르면 머리가 시트 위에 덧댄 판으로 보인다.
            borderTopLeftRadius: SHEET_RADIUS,
            borderTopRightRadius: SHEET_RADIUS,
            paddingTop: HANDLE_HEIGHT,
            paddingHorizontal: 16,
            // 아래로 8. 이 몫까지 머리가 칠해야 스크롤 내용이 그 틈으로 비치지 않는다.
            paddingBottom: 8,
          }}
        >
          <View style={vars(sheetScope)}>{props.header}</View>
        </View>
      )}

      <BottomSheetScrollView
        ref={scrollRef as never}
        testID={props.testId}
        /*
          페이드를 켜고 끄는 판정. 불리언이 뒤집힐 때만 state 가 바뀌므로 구르는 동안 다시
          그리는 일이 거의 없다. `scrollEventThrottle` 은 안 준다 - 라이브러리가 그 값을
          자기 제스처 배선에 맞춰 쥐고 있어 프롭에서 빼 뒀다.
        */
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
          setHiddenAbove(contentOffset.y > 1)
          // 1px 은 소수점 반올림 몫. 0 으로 두면 맨 아래에서 페이드가 깜빡인다.
          setHiddenBelow(contentOffset.y + layoutMeasurement.height < contentSize.height - 1)
        }}
        onContentSizeChange={(_, height) => {
          // 처음 그려질 때와 단계가 갈릴 때. 구르기 전에도 아래에 더 있으면 페이드가 선다.
          contentRef.current = height
          syncHiddenBelow()
        }}
        onLayout={(event) => {
          viewportRef.current = event.nativeEvent.layout.height
          syncHiddenBelow()
        }}
        contentContainerStyle={{
          // 스크롤 내용이 머리 · 바닥 몫을 위아래 여백으로 품으므로 이 하한이 곧 시트 높이의 하한이다.
          minHeight: props.minHeightRatio === undefined ? undefined : frame.height * props.minHeightRatio,
          // 잰 머리 높이에 핸들 몫과 아래 여백이 이미 들어 있다. 두 번 더하지 않는다.
          paddingTop:
            props.header === undefined
              ? HANDLE_HEIGHT + 8
              : headerHeight > 0
                ? headerHeight
                : HEADER_GUESS,
          /*
            바닥 줄이 흐름 밖에 서므로 그 자리를 비워 둔다. 라이브러리는 시트 키를 스크롤
            **내용** 높이 하나로 정하므로, 이 몫이 곧 바닥 줄이 설 자리다. 안 비우면 마지막
            줄이 줄 뒤로 들어간다.

            바닥 줄이 없으면 내용을 아래 모서리 곡선 위로 올린다. 내용은 버튼처럼 곡선에 맞춰 깎을 수 없다.
          */
          paddingBottom:
            props.footer === undefined
              ? contentPadding
              : footerHeight > 0
                ? footerHeight
                : FOOTER_GUESS,
        }}
      >
        {/*
          시트 스코프. `vars()` 를 얹은 `View` 서브트리만 새 표면 기준을 쓴다. 스크롤 뷰가 아니라
          그 안인 것은 `vars()` 가 css-interop 이 아는 요소여야 닿기 때문이다.
        */}
        <View style={vars(sheetScope)}>
          <TutorialScroller value={scrollRef as never}>{props.children}</TutorialScroller>
        </View>

      </BottomSheetScrollView>

      {/*
        구르는 자리의 위아래 끝. 고정된 줄 밑으로 내용이 **옅어지며** 들어간다. 선명한 채로
        사라지면 잘린 것으로 읽힌다. 터치는 안 먹는다(`pointerEvents="none"`).
      */}
      {hiddenAbove && (
      <View
        testID="bottom-sheet-fade-top"
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top:
            props.header === undefined
              ? HANDLE_HEIGHT + 8
              : headerHeight > 0
                ? headerHeight
                : HEADER_GUESS,
          height: FADE_PX,
        }}
      >
        <LinearGradient
          colors={[sheetSurface, fadedOut(sheetSurface)]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={{ flex: 1 }}
        />
      </View>
      )}

      {hiddenBelow && (
      <View
        testID="bottom-sheet-fade-bottom"
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom:
            props.footer === undefined
              ? 0
              : footerHeight > 0
                ? footerHeight
                : FOOTER_GUESS,
          height: FADE_PX,
        }}
      >
        <LinearGradient
          colors={[fadedOut(sheetSurface), sheetSurface]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={{ flex: 1 }}
        />
      </View>
      )}

      {props.footer !== undefined && (
        /*
          바닥 줄은 **스크롤 밖**이다. 시트 상자에 `bottom: 0` 으로 붙으므로 상자가 움직이면
          같은 곡선으로 함께 미끄러진다. 그 몫을 따로 애니메이션하면 줄이 상자보다 앞서 도착해
          단계를 오갈 때 빈 띠가 보인다(그렇게 만들어 봤고 실제로 났다).

          `pointerEvents="box-none"` 이 필수다. 층은 줄 높이만큼만 크지만 자기 상자로 터치를
          먹으면 바로 위 내용이 안 눌린다.
        */
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: FOOTER_LAYER }}
        >
          <View
            testID="bottom-sheet-footer"
            onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
            style={{
              backgroundColor: sheetSurface,
              // 시트 아래 모서리와 같은 값. 네모면 둥근 모서리 자리에 각진 귀퉁이가 선다.
              borderBottomLeftRadius: bottomRadius,
              borderBottomRightRadius: bottomRadius,
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: bottomPadding,
            }}
          >
            <SheetFooterInset.Provider value={buttonGap}>
              <View style={vars(sheetScope)}>{props.footer}</View>
            </SheetFooterInset.Provider>
          </View>
        </View>
      )}

      {/* 갈아 드는 흐림. 머리·내용·바닥 줄을 통째로 덮으므로 층 셋보다 위다. */}
      {step.busy && (
        <StepVeil key={step.turn} surface={sheetSurface} bottomRadius={bottomRadius} onDone={step.done} />
      )}
      </SheetLayer>
    </BottomSheetModal>
  )
}
