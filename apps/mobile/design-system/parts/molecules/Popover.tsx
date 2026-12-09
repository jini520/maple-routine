/**
 * 팝오버 층 · 앵커 팝오버 · 꼬리 molecule 의 브라우저 판. 앱의 투명 `Modal` 자리에, 가장 가까운 자리 잡은 상자(카드의 장면 상자)를 덮는
 * 층을 깐다. 그래서 앵커 사각형은 화면 대신 그 상자 기준 좌표다.
 *
 * 앵커 팝오버는 앱처럼 층과 상자를 재서 자리를 정한다. 가로 자리는 앱과 같은 core `anchorPopover`, 아래 · 위 · 가운데는 core
 * `placePopover` 로 고르고, 재기 전에는 상자를 그리되 보이지 않게 둔다. 브라우저에는 안전영역과 하단바가 없어 층 위아래 끝이 한계다
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { CARET_HEIGHT, CARET_OVERLAP, CARET_WIDTH, anchorPopover } from '@maple-routine/core/lib/popover-anchor'
import { placePopover } from '@maple-routine/core/lib/place-dropdown'

import type {
  AnchoredPopover as AppAnchoredPopover,
  PopoverCaret as AppPopoverCaret,
  PopoverLayer as AppPopoverLayer,
} from '../../../src/components/molecules/Popover/Popover'
import { buildPopoverScopeVariables, toColorVariableName } from '../../../src/theme/theme-vars'
import { Pressable, View, joinClass } from '../../native'
import { useThemeAppearance } from '../../theme'

/** 상자가 층 좌우 끝에서 띄우는 기본 거리와 위아래 끝에서 띄우는 거리. 앱 부품과 같은 값 */
const EDGE_GAP = 12
const WINDOW_EDGE_GAP = 12
/** 앵커 밑변과 상자 윗변 사이. 앱 부품과 같은 값 */
const POPOVER_GAP = 8

/** 끝만 둥근 삼각형 꼬리. 앱 부품과 같은 경로이고, 위 · 아래는 12 × 7, 왼쪽 · 오른쪽은 7 × 12 다 */
const CARET_PATH = {
  top: 'M0 7 L4.6 1.4 Q6 -0.3 7.4 1.4 L12 7 Z',
  bottom: 'M0 0 L4.6 5.6 Q6 7.3 7.4 5.6 L12 0 Z',
  left: 'M7 0 L1.4 4.6 Q-0.3 6 1.4 7.4 L7 12 Z',
  right: 'M0 0 L5.6 4.6 Q7.3 6 5.6 7.4 L0 12 Z',
} as const

/**
 * 상자 한 변에 붙어 앵커를 가리키는 꼬리. 상자와 같은 팝오버 표면색이고 선이 없다
 * @example <PopoverCaret edge="bottom" left={94} />
 */
export function PopoverCaret(props: Parameters<typeof AppPopoverCaret>[0]): React.JSX.Element {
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
        ...('left' in props ? { left: props.left } : { top: props.top }),
        [props.edge]: outside,
      }}
    >
      <svg width={width} height={height} style={{ display: 'block', overflow: 'visible' }}>
        <path d={CARET_PATH[props.edge]} fill={fill} />
      </svg>
    </View>
  )
}

/** 장면 상자 전체를 덮는 닫기 층. 내용은 `children` 으로 그 위에 그린다 */
export function PopoverLayer(props: Parameters<typeof AppPopoverLayer>[0]): React.JSX.Element {
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Pressable
        testID={props.closeTestID}
        aria-label={props.closeLabel}
        onPress={props.onClose}
        className={`flex-1${props.scrim === true ? ' bg-scrim' : ''}`}
        style={props.scrim === true ? { opacity: 0.5 } : undefined}
      />
      {props.children}
    </View>
  )
}

interface Size {
  readonly width: number
  readonly height: number
}

/**
 * 앵커 아래에 꼬리를 달고 뜨는 상자. 아래가 모자라면 위로 뒤집고, 둘 다 모자라면 가운데로 옮긴다
 * @example <AnchoredPopover testID="manual-completion-popover" ariaLabel="직접 기록 설명" closeLabel="설명 닫기" anchor={anchor} width={248} onClose={close} className="p-3">…</AnchoredPopover>
 */
export function AnchoredPopover(props: Parameters<typeof AppAnchoredPopover>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const box = useRef<HTMLDivElement>(null)
  // 층(장면 상자)과 상자의 크기. 앱의 화면 폭과 `onLayout` 자리다. 카드를 HTML 로 그리는 node 에서는 재지 못해 상자가 보이지 않는다
  const [layer, setLayer] = useState<Size | null>(null)
  const [content, setContent] = useState<Size | null>(null)
  useEffect(() => {
    const node = box.current
    const parent = node?.parentElement
    if (node === null || node === undefined || parent === null || parent === undefined) return
    const observer = new ResizeObserver(() => {
      setLayer({ width: parent.clientWidth, height: parent.clientHeight })
      setContent({ width: node.offsetWidth, height: node.offsetHeight })
    })
    observer.observe(parent)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const { anchor } = props
  const edgeGap = props.edgeGap ?? EDGE_GAP
  const containerWidth = layer?.width ?? 0
  const boxWidth = props.width ?? content?.width ?? 0
  const geometry = anchorPopover({
    containerWidth,
    anchorCenterX: anchor === null ? 0 : anchor.left + anchor.width / 2,
    popoverWidth: boxWidth,
    edgeGap,
    caretSize: CARET_WIDTH,
  })
  const measured = anchor !== null && layer !== null && content !== null
  const placement = measured
    ? placePopover({
        anchorTop: anchor.top,
        anchorHeight: anchor.height,
        contentHeight: content.height,
        windowHeight: layer.height,
        safeTop: 0,
        safeBottom: 0,
        edgeGap: WINDOW_EDGE_GAP,
        gap: POPOVER_GAP,
      })
    : { side: 'below' as const, top: anchor === null ? 0 : anchor.top + anchor.height + POPOVER_GAP }
  const center = placement.side === 'center'
  const hasWidth = props.width !== undefined || content !== null

  const style: CSSProperties = {
    ...(buildPopoverScopeVariables(definition) as CSSProperties),
    // 내용 폭을 재기 전에는 왼쪽 끝에 둔다. 오른쪽에 두고 재면 남은 폭에 맞춰 줄이 접힌 폭을 잰다
    left: !hasWidth ? 0 : center ? (containerWidth - boxWidth) / 2 : geometry.left,
    top: placement.top,
    width: props.width,
    maxWidth: layer === null ? undefined : containerWidth - edgeGap * 2,
    opacity: measured ? undefined : 0,
  }

  return (
    <PopoverLayer closeLabel={props.closeLabel} onClose={props.onClose} scrim={center} closeTestID={`${props.testID}-scrim`}>
      <div
        ref={box}
        data-testid={props.testID}
        role="dialog"
        aria-label={props.ariaLabel}
        className={joinClass('rn-view absolute rounded-[12px] bg-surface shadow-lg', props.className)}
        style={style}
      >
        {!center && (
          <PopoverCaret testID={`${props.testID}-caret`} edge={placement.side === 'below' ? 'top' : 'bottom'} left={geometry.caretLeft} />
        )}
        {props.children}
      </div>
    </PopoverLayer>
  )
}
