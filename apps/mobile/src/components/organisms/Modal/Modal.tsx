/**
 * 모달은 오버레이 + 패널 두 조각의 합성이다.
 *
 * 프롭이 아니라 구조인 것은 껍데기의 유무가 켜고 끄는 속성이 아니라 어떤 패널을 쓰는가 의
 * 문제이기 때문이다. 덕분에 부정 불리언이 사라지고 `footer` 는 그것이 실제로 의미를
 * 갖는 패널에만 붙는다.
 *
 * 오버레이가 소유하는 취약 구조(전체 화면 덮기·스크림·안전영역 오프셋·바깥 탭)는 한곳에
 * 남는다. 호출부가 그 관계를 깰 수 없다.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Dimensions,
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { vars } from 'nativewind'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { holdTutorial } from '@maple-routine/core/features/tutorial/store'

import { XIcon } from '../../atoms'
import { useBootSplashDone } from '../../../hooks/useBootSplashDone'
import { useInDemo } from '../../../lib/demo-stage'
import { MODAL_TOP_GAP_PX, resolveModalMaxHeight } from '../../../lib/modal-max-height'
import { overlayWindowHeightPx } from '../../../lib/modal-metrics'
import { useNativeModalGate } from '../../../lib/native-modal-gate'
import { TutorialFrame } from '../../../lib/tutorial-anchor-registry'
import { useOpenOverlay } from '../../../lib/open-overlays'
import { LinearGradient } from '../../../lib/nativewind-interop'
import { useScreenLayout } from '../../../lib/screen-layout'
import { useThemeAppearance } from '../../../theme/context'
import { buildSheetScopeVariables } from '../../../theme/theme-vars'
import { ToastStack } from '../Toast/ToastStack'

export interface ModalProps {
  onClose: () => void
  /**
   * `Modal.Card` 또는 `Modal.Panel` 하나.
   *
   * 패널을 빼고 내용을 직접 넣으면 터치가 오버레이로 떨어져 안쪽을 눌러도 모달이 닫힌다.
   * responder 선언은 패널이 소유한다.
   */
  children: ReactNode
  testId?: string
  /**
   * 세로 위치. 기본 `top`. 키보드가 뜨면 화면이 줄어드는데 중앙 정렬이면 중앙이 키보드 높이의
   * 절반만큼 이동해 모달이 크게 튄다. 상단 고정이면 가용 높이가 줄어도 위치가 그대로다.
   * 키보드를 띄우지 않는 모달만 `center` 를 쓴다.
   */
  align?: 'top' | 'center'
  /** 떠 있는 다른 모달을 모두 내리고 혼자 서는가. 닫을 때까지 앱을 쓸 수 없는 알림만 켠다. */
  alone?: boolean
}

interface ModalPanelProps {
  children: ReactNode
  /** 패널 최대 너비 Tailwind 클래스. 기본 `max-w-sm`. */
  maxWidth?: string
}

/**
 * 카드 오른쪽 위 닫기 X. 물러나기만 하는 길(`나중에` · `취소`)의 자리. 구르는 칸 밖이라 내용이 굴러도 남는다.
 * 머리 줄은 제목이 X 밑으로 들어가지 않게 오른쪽을 24 비워야 한다.
 */
export interface ModalClose {
  onPress: () => void
  disabled?: boolean
  testID?: string
}

interface ModalCardProps extends ModalPanelProps {
  /** 카드 바닥에 고정되는 버튼 줄. 카드가 상한에 닿아도 늘 보인다. 없으면 카드 전체가 구른다. */
  footer?: ReactNode
  close?: ModalClose
}

/** 터치를 이 요소가 가져가게 하는 responder. 바깥으로 흘러가 모달이 닫히는 것을 막는다. */
const claimTouch = (): boolean => true

/** 패널이 가질 수 있는 높이. 오버레이가 안전영역과 정렬에서 내려 준다. */
const MaxHeightContext = createContext<number | undefined>(undefined)

/** 구르는 칸이 가려진 쪽 끝에 까는 페이드 길이. 시트와 같은 값이다. */
const FADE_PX = 16

/** 같은 색의 알파 0. 표면색이 8자리로 올 수도 있어 앞 7자리만 쓴다. */
function fadedOut(color: string): string {
  return `${color.slice(0, 7)}00`
}

/**
 * 상한 안에서 넘치는 몫만 구르는 칸. 위아래로 가려진 내용이 있을 때만 그쪽에 페이드를 깐다.
 *
 * 넘치지 않으면 스크롤을 끈다. 켜 두면 모달 안의 제스처(파티 인원 모달의 비율 슬라이더)와
 * 세로 스크롤이 다툰다.
 */
function CapScroll(props: { children: ReactNode; surface?: string; testId: string }): React.JSX.Element {
  const viewportRef = useRef(0)
  const contentRef = useRef(0)
  const [overflows, setOverflows] = useState(false)
  const [hiddenAbove, setHiddenAbove] = useState(false)
  const [hiddenBelow, setHiddenBelow] = useState(false)

  function sync(): void {
    // 1px 은 소수점 반올림 몫. 0 으로 두면 맨 아래에서 페이드가 깜빡인다.
    const over = contentRef.current > viewportRef.current + 1
    setOverflows(over)
    setHiddenBelow(over)
  }

  return (
    <View style={{ flexShrink: 1 }}>
      <ScrollView
        testID={props.testId}
        scrollEnabled={overflows}
        bounces={false}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        style={{ flexGrow: 0 }}
        onLayout={(event) => {
          viewportRef.current = event.nativeEvent.layout.height
          sync()
        }}
        onContentSizeChange={(_, height) => {
          contentRef.current = height
          sync()
        }}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
          setHiddenAbove(contentOffset.y > 1)
          setHiddenBelow(contentOffset.y + layoutMeasurement.height < contentSize.height - 1)
        }}
      >
        {props.children}
      </ScrollView>
      {props.surface !== undefined && hiddenAbove && (
        <View
          testID={`${props.testId.replace(/-scroll$/, '')}-fade-top`}
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, top: 0, height: FADE_PX }}
        >
          <LinearGradient
            colors={[props.surface, fadedOut(props.surface)]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={{ flex: 1 }}
          />
        </View>
      )}
      {props.surface !== undefined && hiddenBelow && (
        <View
          testID={`${props.testId.replace(/-scroll$/, '')}-fade-bottom`}
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE_PX }}
        >
          <LinearGradient
            colors={[fadedOut(props.surface), props.surface]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={{ flex: 1 }}
          />
        </View>
      )}
    </View>
  )
}

/**
 * 가운데 모달의 패널 껍데기. 테두리 없이 바탕색 차이로만 스크림과 갈린다.
 *
 * 다크에서는 바텀시트처럼 표면 계열을 한 칸 올린다. 다크 바탕은 매우 어두워 표면색을 그대로 두면 가장자리가
 * 스크림에 묻힌다. 변수는 바깥 층에서 다시 선언하고 색은 안쪽 층이 칠한다. 같은 층에 두면 그 층의 색이 옛 값으로 풀린다.
 *
 * RN `Modal` 밖에서 스크림을 직접 까는 화면(게임 데이터 잠금 화면 · 입력 카드)도 이 껍데기를 그대로 쓴다.
 */
export function ModalSurface(props: {
  children: ReactNode
  /** 패널 최대 너비 Tailwind 클래스. 기본 `max-w-sm`. */
  maxWidth?: string
  /** 안쪽 여백 Tailwind 클래스. 기본 `p-6`. 높이가 숫자 판 판정에 들어가는 입력 카드는 `p-4` 다. */
  padding?: string
  maxHeight?: number
  testID?: string
  /** 안쪽 터치를 패널이 가져갈지. RN `Modal` 안에서만 켠다. 안 켜면 터치가 오버레이로 떨어져 모달이 닫힌다. */
  claimsTouch?: boolean
  close?: ModalClose
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const close = props.close
  return (
    <View style={vars(buildSheetScopeVariables(definition))} className={`w-full ${props.maxWidth ?? 'max-w-sm'}`}>
      <View
        testID={props.testID}
        onStartShouldSetResponder={props.claimsTouch === true ? claimTouch : undefined}
        className={`rounded-[14px] bg-surface ${props.padding ?? 'p-6'}`}
        style={{ maxHeight: props.maxHeight }}
      >
        {props.children}
        {/* 아이콘이 카드 위 · 오른쪽 끝에서 20 안쪽에 서도록 누르는 칸 44 를 8 안쪽에 둔다. */}
        {close !== undefined && (
          <Pressable
            testID={close.testID}
            role="button"
            aria-label="닫기"
            onPress={close.onPress}
            disabled={close.disabled}
            className={`absolute right-2 top-2 h-11 w-11 items-center justify-center${close.disabled === true ? ' opacity-50' : ''}`}
          >
            <XIcon className="h-5 w-5 text-text-muted" aria-hidden />
          </Pressable>
        )}
      </View>
    </View>
  )
}

/** 모달 대부분이 쓰는 패널. 내용은 상한 안에서 구르고 버튼 줄은 바닥에 고정된다. */
function ModalCard(props: ModalCardProps): React.JSX.Element {
  const maxHeight = useContext(MaxHeightContext)
  const { definition } = useThemeAppearance()
  return (
    <ModalSurface testID="modal-card" claimsTouch maxWidth={props.maxWidth} maxHeight={maxHeight} close={props.close}>
      {/* 페이드는 패널과 같은 색이어야 경계가 안 보인다. 다크에서 올린 표면색을 값으로 넘긴다. */}
      <CapScroll testId="modal-card-scroll" surface={buildSheetScopeVariables(definition)['--color-surface']}>
        {props.children}
      </CapScroll>
      {props.footer}
    </ModalSurface>
  )
}

/**
 * 껍데기 없이 위치만 잡는 패널. children 이 자기 카드 스타일을 직접 두를 때 쓴다.
 *
 * 지금 쓰는 곳은 `PartySizeModal` 하나다. 히어로 일러스트가 모서리까지 가야 해서 `Modal.Card` 의
 * `p-6` 안에 들어갈 수 없다. 판의 색과 다크 표면 올리기는 그 자식이 `ModalSurface` 와 같게 직접 칠한다.
 */
function ModalPanel(props: ModalPanelProps): React.JSX.Element {
  const maxHeight = useContext(MaxHeightContext)
  const frame = useRef<View>(null)
  return (
    <View
      ref={frame}
      testID="modal-panel"
      onStartShouldSetResponder={claimTouch}
      className={`w-full ${props.maxWidth ?? 'max-w-sm'}`}
      style={{ maxHeight }}
    >
      <CapScroll testId="modal-panel-scroll">
        <TutorialFrame value={frame}>{props.children}</TutorialFrame>
      </CapScroll>
    </View>
  )
}

/**
 * 안드로이드에서 스크림이 **하단 내비 영역을 한 박자 늦게 덮는 것**을 막는 최소 높이.
 *
 * RN 모달의 크기는 안드로이드가 잰 값이 state 로 건너와 정해진다
 * (`DialogRootViewGroup.onSizeChanged` → `updateState({screenHeight})`). 그 값이 두 번 온다.
 * 창이 붙기 전 높이가 먼저 오고, `enableEdgeToEdge()` 의 인셋이 자리잡은 뒤 전체 높이가 온다.
 * `flex-1` 은 그것을 그대로 따라가므로 첫 프레임의 스크림에 내비 바 띠만 빠진다.
 *
 * 표시 높이는 늦게 안 온다. 그것으로 바닥을 깔면 첫 프레임부터 끝까지 덮는다. 창보다 크면
 * 창이 잘라내므로 넘치는 쪽은 안 보인다.
 *
 * iOS 는 모달이 전체 화면 뷰라 이 문제가 없다.
 */
function scrimMinHeight(): number | undefined {
  if (Platform.OS !== 'android') return undefined
  return Dimensions.get('screen').height
}

export function Modal(props: ModalProps): React.JSX.Element | null {
  const insets = useSafeAreaInsets()
  const layout = useScreenLayout()
  const splashDone = useBootSplashDone()
  // 앱을 다시 띄우기 직전에 내린다. 떠 있는 채 다시 띄우면 iOS 에서 이 모달의 빈 화면이 남아 터치를 모두 막는다.
  const gate = useNativeModalGate(splashDone, props.alone)
  const inDemo = useInDemo()
  // 데모의 창은 따로 띄우는 창이 아니라 토스트를 가리지 않는다.
  const token = useOpenOverlay('modal', splashDone && gate.visible && !inDemo)
  const align = props.align ?? 'top'
  const maxHeight = resolveModalMaxHeight({
    windowHeightPx: overlayWindowHeightPx(layout.windowHeightPx),
    insetTopPx: insets.top,
    insetBottomPx: insets.bottom,
    align,
  })

  useEffect(() => (inDemo ? undefined : holdTutorial()), [inDemo])

  // RN 의 기본 방향이 column 이라 두 축의 클래스가 서로 바뀐다. 그려지는 결과는 같다.
  const overlay = (
    <Pressable
      testID={props.testId}
      onPress={props.onClose}
      className={`flex-1 items-center bg-scrim px-4 ${align === 'center' ? 'justify-center' : ''}`}
      // 상단 정렬은 안전영역(상태바·노치)만큼 내린 뒤 여백을 더 둬 화면 끝에 붙지 않게 한다.
      // 카드는 콘텐츠 폭 안에 선다. 스크림만 오른쪽 레일까지 덮는다.
      style={{
        ...(align === 'center' ? null : { paddingTop: insets.top + MODAL_TOP_GAP_PX }),
        ...(layout.railWidthPx === 0 ? null : { paddingRight: 16 + layout.railWidthPx }),
        minHeight: scrimMinHeight(),
      }}
    >
      <MaxHeightContext.Provider value={maxHeight}>{props.children}</MaxHeightContext.Provider>
    </Pressable>
  )

  // 데모 화면은 튜토리얼 층 안이라 창을 따로 띄우면 층 위로 올라온다.
  if (inDemo) return <View style={StyleSheet.absoluteFill}>{overlay}</View>

  // RN `Modal` 은 따로 창을 띄워 트리 맨 위의 `BootSplash` 보다도 위에 그려진다. 걷히기 전에 그리면 주황 화면 위에 뜬다.
  if (!splashDone) return null

  return (
    <RNModal
      testID={props.testId === undefined ? undefined : `${props.testId}-modal`}
      visible={gate.visible}
      onDismiss={gate.onDismiss}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onClose}
    >
      {/*
        **제스처 뿌리를 모달 안에 한 번 더 세운다.** 안드로이드에서 RN `Modal` 은 별도 네이티브
        창이라 앱 루트의 `GestureHandlerRootView` 밖이고, 그 창 안의 제스처는 이벤트를 하나도
        못 받는다. 탭은 RN 응답자 시스템이라 멀쩡해서, 증상이 **눌리는데 끌리지 않는다** 로 온다
        (실기기 계측: 같은 스와이프에 트리에서는 17건, 모달 안에서는 0건).
      */}
      <GestureHandlerRootView testID="modal-gesture-root" style={{ flex: 1 }}>
        {overlay}
        {/* 이 창은 다른 네이티브 창이라 밖에서 그린 토스트가 덮지 못한다. 열려 있는 동안의 토스트는 여기서 그린다. */}
        <ToastStack place="top" modal={token} />
      </GestureHandlerRootView>
    </RNModal>
  )
}

Modal.Card = ModalCard
Modal.Panel = ModalPanel
