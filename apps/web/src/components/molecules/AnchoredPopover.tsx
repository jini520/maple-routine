'use client'

import { CARET_HEIGHT, CARET_WIDTH } from '@maple-routine/core/lib/popover-anchor'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

import { useInDemo } from '../../lib/demo-stage'
import { fixedFrameOf } from '../../lib/fixed-frame'

/** 꼬리가 판 밖으로 내미는 높이. 밑변은 판의 변에 0.5 겹친다 */
export const CARET_REACH = CARET_HEIGHT - 0.5
/** 앵커와 팝오버 판 사이. 꼬리(높이 7)가 이 사이에 든다 */
const GAP = 12
/** 꼬리 없는 드롭다운 목록과 칸 사이 */
const LIST_GAP = 6
/** 화면 끝과 판 사이에 남기는 여백 */
const EDGE = 8
/** 꼬리가 판의 둥근 모서리에 걸리지 않게 끝에서 떼는 폭 */
const CARET_INSET = 18

/** 판을 앵커의 어디에 맞추는가. `start` 는 왼쪽 끝, `end` 는 오른쪽 끝, `center` 는 가운데 */
export type PopoverAlign = 'center' | 'start' | 'end'

interface Placement {
  readonly left: number
  readonly top: number
  readonly caretX: number
  readonly above: boolean
}

/** 판을 가둘 가로 범위. 화면 좌표다 */
export type PopoverBounds = Pick<DOMRect, 'left' | 'right'>

/**
 * 판의 자리. 앵커 아래에 `gap` 만큼 띄워 놓고, 화면 아래로 넘치면 앵커 위에 놓는다. 좌우는 화면 안으로 밀고 꼬리는 앵커 가운데를 가리킨다.
 * `bounds` 를 주면 좌우를 그 안으로도 민다.
 *
 * @example placePopover(rect, { width: 240, height: 120 }, 'end', { width: 1440, height: 900 })
 */
export function placePopover(
  anchor: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>,
  box: { readonly width: number; readonly height: number },
  align: PopoverAlign,
  viewport: { readonly width: number; readonly height: number },
  bounds?: PopoverBounds,
  gap = GAP,
): Placement {
  const center = (anchor.left + anchor.right) / 2
  const wanted = align === 'start' ? anchor.left : align === 'end' ? anchor.right - box.width : center - box.width / 2
  const lowest = Math.max(EDGE, bounds?.left ?? EDGE)
  const highest = Math.min(viewport.width - EDGE, bounds?.right ?? viewport.width - EDGE) - box.width
  const left = Math.min(Math.max(lowest, wanted), Math.max(lowest, highest))
  const below = anchor.bottom + gap
  const above = below + box.height > viewport.height - EDGE && anchor.top - gap - box.height >= EDGE
  const caretX = Math.min(Math.max(CARET_INSET, center - left), box.width - CARET_INSET)
  return { left, top: above ? anchor.top - gap - box.height : below, caretX, above }
}

/** 끝만 둥근 삼각형 꼬리. 판과 같은 색이다. 가계부 칸 아래에 붙는 판(`AmountPopover` · `ItemSuggest`)도 같은 꼬리를 쓴다 */
export function PopoverCaret({
  x,
  above = false,
  fill = 'fill-popover',
}: {
  readonly x: number
  readonly above?: boolean
  /** 판의 바탕색 클래스(`fill-popover` · `fill-panel`) */
  readonly fill?: string
}) {
  return (
    <svg
      aria-hidden="true"
      width={CARET_WIDTH}
      height={CARET_HEIGHT}
      viewBox={`0 0 ${CARET_WIDTH} ${CARET_HEIGHT}`}
      className={`absolute ${fill} ${above ? 'rotate-180' : ''}`}
      style={{ left: x - CARET_WIDTH / 2, ...(above ? { bottom: -CARET_REACH } : { top: -CARET_REACH }) }}
    >
      <path d="M0 7 L4.7 1.3 Q6 -0.3 7.3 1.3 L12 7 Z" />
    </svg>
  )
}

/**
 * 누른 자리에 붙는 팝오버 판. 밝은 `popover` 바탕 · 그림자 한 겹 · 앵커를 가리키는 둥근 꼬리다. 그림자는 꼬리까지 두르게 판의 모양을 따른다. 바깥을 누르거나 Esc 를 누르거나 뒤가
 * 굴러가면 닫는다. 창 안의 스크롤 상자가 자르지 않게 화면 기준으로 띄우고, 자리와 넘침은 판의 기준 상자(`fixedFrameOf`) 안에서 센다.
 *
 * 처음 한 번은 보이지 않게 그려 판의 크기를 잰 뒤 자리를 잡는다. 크기를 모르면 가운데 맞춤과 위로 뒤집기를 정할 수 없다.
 *
 * @example
 * {rect === null ? null : <AnchoredPopover anchor={buttonRef} anchorRect={rect} align="end" label="스케줄 추가" onClose={close}>…</AnchoredPopover>}
 */
export function AnchoredPopover({
  anchor,
  anchorRect,
  align = 'center',
  bounds,
  caret = true,
  gap = caret ? GAP : LIST_GAP,
  label,
  onClose,
  className = '',
  children,
}: {
  /** 바깥 누르기를 가를 앵커 */
  readonly anchor: RefObject<HTMLElement | null>
  /** 연 순간의 앵커 자리. 연 쪽이 누를 때 잰다 */
  readonly anchorRect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  readonly align?: PopoverAlign
  /** 판을 가둘 가로 범위. 연 쪽이 누를 때 잰다. 없으면 화면 안이다 */
  readonly bounds?: PopoverBounds
  /** 꼬리를 다는가. 드롭다운 목록은 칸과 같은 폭으로 칸에 붙어 서서 어느 칸의 목록인지 이미 보이므로 안 단다 */
  readonly caret?: boolean
  /** 앵커와 판 사이. 기본은 꼬리가 있으면 12, 없으면 6 */
  readonly gap?: number
  readonly label: string
  readonly onClose: () => void
  /** 판의 모서리 · 여백 · 배치 */
  readonly className?: string
  readonly children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const inDemo = useInDemo()
  const [placement, setPlacement] = useState<Placement | null>(null)

  useLayoutEffect(() => {
    const element = box.current
    if (element === null) return
    const frame = fixedFrameOf(element)
    setPlacement(
      placePopover(
        { left: anchorRect.left - frame.left, right: anchorRect.right - frame.left, top: anchorRect.top - frame.top, bottom: anchorRect.bottom - frame.top },
        { width: element.offsetWidth, height: element.offsetHeight },
        align,
        { width: frame.width, height: frame.height },
        bounds === undefined ? undefined : { left: bounds.left - frame.left, right: bounds.right - frame.left },
        gap,
      ),
    )
  }, [anchorRect, align, bounds, gap])

  useEffect(() => {
    if (inDemo) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (box.current?.contains(target) === true || anchor.current?.contains(target) === true) return
      onClose()
    }
    // 창의 Esc 보다 먼저 받아 팝오버만 닫는다.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      onClose()
    }
    // 연 뒤에 뒤가 굴러가면 앵커와 떨어진 채 남는다. 굴리면 닫는다.
    const onScroll = (event: Event) => {
      if (box.current?.contains(event.target as Node) !== true) onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [inDemo, anchor, onClose])

  return (
    <div
      ref={box}
      role="dialog"
      aria-label={label}
      className={`fixed z-[55] bg-popover drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)] ${className}`}
      style={placement === null ? { left: 0, top: 0, visibility: 'hidden' } : { left: placement.left, top: placement.top }}
    >
      {placement === null || !caret ? null : <PopoverCaret x={placement.caretX} above={placement.above} />}
      {children}
    </div>
  )
}
