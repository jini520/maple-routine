/**
 * 팝오버를 띄우는 층과 앵커에 붙는 상자.
 *
 * 닫기 층은 이 층이 쥔다. 팝오버를 연 컴포넌트 안에 깔면 그 컴포넌트 영역만 덮어서 바깥을 눌러도
 * 안 닫힌다. 내용도 같은 `Modal` 안에 그린다. 다른 창에 두면 닫기 층이 상자 위에 깔려 상자 안을
 * 누르는 것이 전부 닫기로 먹힌다.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Dimensions, Modal, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { vars } from 'nativewind'
import Svg, { Path } from 'react-native-svg'

import type { PopoverAnchorRect } from '../../../hooks/useAnchoredPopover'
import { usePopoverPlacement } from '../../../hooks/usePopoverPlacement'
import { CARET_HEIGHT, CARET_OVERLAP, CARET_WIDTH, anchorPopover } from '@maple-routine/core/lib/popover-anchor'
import { useInDemo } from '../../../lib/demo-stage'
import { useNativeModalGate } from '../../../lib/native-modal-gate'
import { useScreenLayout } from '../../../lib/screen-layout'
import { useThemeAppearance } from '../../../theme/context'
import { buildPopoverScopeVariables, toColorVariableName } from '../../../theme/theme-vars'
import { CARET_PATH, POPOVER_EDGE_GAP, POPOVER_GAP } from './popover-shape'

/**
 * 상자 한 변에 붙어 앵커를 가리키는 꼬리. 상자와 같은 팝오버 표면색이고 선이 없다.
 *
 * 위 · 아래 변이면 `left`, 왼쪽 · 오른쪽 변이면 `top` 으로 변을 따라 선 자리를 준다.
 *
 * @example
 * <PopoverCaret testID="market-chart-tip-caret" edge="bottom" left={tipAt(xOf(pressed, bounds)).caretLeft} />
 * <PopoverCaret testID="stats-cumulative-bubble-caret" edge={bubble.side === 'left' ? 'right' : 'left'} top={bubble.caretTop} />
 */
export function PopoverCaret(
  props: (
    | {
        /** 꼬리가 붙는 상자 변. `top` 이면 위를 가리킨다 */
        edge: 'top' | 'bottom'
        /** 상자 왼쪽 변에서 꼬리 왼쪽 끝까지 */
        left: number
      }
    | {
        /** 꼬리가 붙는 상자 변. `left` 면 왼쪽을 가리킨다 */
        edge: 'left' | 'right'
        /** 상자 위 변에서 꼬리 위 끝까지 */
        top: number
      }
    | {
        edge: 'left' | 'right'
        /** 상자 아래 변에서 꼬리 아래 끝까지 */
        bottom: number
      }
  ) & { testID?: string },
): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const fill = buildPopoverScopeVariables(definition)[toColorVariableName('surface')]
  const outside = CARET_OVERLAP - CARET_HEIGHT
  const vertical = props.edge === 'left' || props.edge === 'right'
  const width = vertical ? CARET_HEIGHT : CARET_WIDTH
  const height = vertical ? CARET_WIDTH : CARET_HEIGHT
  return (
    <View
      testID={props.testID}
      aria-hidden
      pointerEvents="none"
      style={{
        position: 'absolute',
        width,
        height,
        ...('left' in props ? { left: props.left } : 'top' in props ? { top: props.top } : { bottom: props.bottom }),
        [props.edge]: outside,
      }}
    >
      <Svg width={width} height={height}>
        <Path d={CARET_PATH[props.edge]} fill={fill} />
      </Svg>
    </View>
  )
}

/** 투명 `Modal` 과 화면 전체를 덮는 닫기 층. 내용은 `children` 으로 그 위에 그린다. 화면을 돌리면 닫힌다. 데모 화면에서는 창 없이 그 자리에 그린다 */
export function PopoverLayer(props: {
  /** 닫기 층의 접근성 이름 */
  closeLabel: string
  onClose: () => void
  /** 앵커를 버리고 가운데로 옮겼을 때 까는 옅은 스크림 */
  scrim?: boolean
  closeTestID?: string
  children: ReactNode
}): React.JSX.Element {
  const inDemo = useInDemo()
  const gate = useNativeModalGate(!inDemo)
  const { onClose } = props
  // 돌리면 앵커가 다른 자리로 간다. 전에 잰 자리에 두면 상자가 엉뚱한 것을 가리킨다.
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', onClose)
    return () => subscription.remove()
  }, [onClose])

  if (inDemo) return <View style={StyleSheet.absoluteFill}>{props.children}</View>
  return (
    <Modal
      visible={gate.visible}
      onDismiss={gate.onDismiss}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onClose}
    >
      <Pressable
        testID={props.closeTestID}
        aria-label={props.closeLabel}
        onPress={props.onClose}
        className={`flex-1${props.scrim === true ? ' bg-scrim' : ''}`}
        style={props.scrim === true ? { opacity: 0.5 } : undefined}
      />
      {props.children}
    </Modal>
  )
}

/**
 * 앵커 아래에 꼬리를 달고 뜨는 상자. 아래가 모자라면 위로 뒤집고, 둘 다 모자라면 가운데로 옮긴다.
 *
 * @example
 * <AnchoredPopover testID="manual-completion-popover" ariaLabel="직접 기록 설명" closeLabel="설명 닫기"
 *   anchor={anchor} width={248} onClose={close} className="p-3">…</AnchoredPopover>
 */
export function AnchoredPopover(props: {
  /** `null` 이면 아직 못 쟀다. 그리되 보이지 않는다 */
  anchor: PopoverAnchorRect | null
  onClose: () => void
  closeLabel: string
  ariaLabel: string
  testID: string
  /** 고정 폭. 안 주면 내용이 정하고 화면 안쪽이 상한이다 */
  width?: number
  /** 상자가 화면 끝에서 띄울 거리. 기본 12. 화면 여백보다 안쪽 타일에 붙은 팝오버가 그 타일 변을 준다 */
  edgeGap?: number
  /** 앵커와 상자 사이. 기본 8 */
  gap?: number
  /** 상자의 안쪽 여백 등 */
  className?: string
  children: ReactNode
}): React.JSX.Element {
  const contentWidthPx = useScreenLayout((layout) => layout.contentWidthPx)
  const { definition } = useThemeAppearance()
  const { anchor } = props
  const edgeGap = props.edgeGap ?? POPOVER_EDGE_GAP
  const placement = usePopoverPlacement(anchor, props.gap ?? POPOVER_GAP)
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null)
  const boxWidth = props.width ?? measuredWidth ?? 0

  const geometry = anchorPopover({
    containerWidth: contentWidthPx,
    anchorCenterX: anchor === null ? 0 : anchor.left + anchor.width / 2,
    popoverWidth: boxWidth,
    edgeGap,
    caretSize: CARET_WIDTH,
  })
  const center = placement.side === 'center'
  const hasWidth = props.width !== undefined || measuredWidth !== null
  const shown = placement.measured && hasWidth

  function onLayout(event: LayoutChangeEvent): void {
    setMeasuredWidth(event.nativeEvent.layout.width)
    placement.onLayout(event)
  }

  return (
    <PopoverLayer closeLabel={props.closeLabel} onClose={props.onClose} scrim={center} closeTestID={`${props.testID}-scrim`}>
      <View
        testID={props.testID}
        role="dialog"
        aria-label={props.ariaLabel}
        onLayout={onLayout}
        style={[
          vars(buildPopoverScopeVariables(definition)),
          {
            // 내용 폭을 재기 전에는 왼쪽 끝에 둔다. 오른쪽에 두고 재면 남은 폭에 맞춰 줄이 접힌 폭을 잰다.
            left: !hasWidth ? 0 : center ? (contentWidthPx - boxWidth) / 2 : geometry.left,
            top: placement.top,
            width: props.width,
            maxWidth: contentWidthPx - edgeGap * 2,
            opacity: shown ? undefined : 0,
          },
        ]}
        className={`absolute rounded-[12px] bg-surface shadow-lg ${props.className ?? ''}`}
      >
        {!center && (
          <PopoverCaret
            testID={`${props.testID}-caret`}
            edge={placement.side === 'below' ? 'top' : 'bottom'}
            left={geometry.caretLeft}
          />
        )}
        {props.children}
      </View>
    </PopoverLayer>
  )
}
