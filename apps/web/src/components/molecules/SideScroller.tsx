'use client'

import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

const ARROW_SIZE = 40
/** 판 끝에서 화살표 바깥 끝까지. 화살표가 판 바깥에 선다 */
const OUTER_OFFSET = 56
/** 판 바깥이 그만큼 없는 창에서의 값. 화살표가 판 끝에 반쯤 걸친다 */
const EDGE_OFFSET = ARROW_SIZE / 2

/**
 * 화살표를 눌렀을 때 넘길 자리. 칸 경계에 맞춰 한 칸씩 간다. 손으로 반쯤 넘긴 자리에서도 다음 경계로 간다.
 *
 * 브라우저는 넘긴 자리를 정수로 두어 칸 폭이 소수면 경계보다 조금 앞에 선다. 그 차이(칸의 1%)는 경계에 선 것으로 친다. 아니면 누른
 * 화살표가 같은 경계로 다시 가서 헛돈다.
 *
 * @param direction 앞(-1) · 뒤(1)
 * @param maxScroll 띠를 넘길 수 있는 가장 먼 자리
 * @param step 칸 하나와 사이를 더한 폭
 */
export function stepScroll(scrollLeft: number, direction: -1 | 1, maxScroll: number, step: number): number {
  const index = scrollLeft / step
  const target = (direction === 1 ? Math.floor(index + 0.01) + 1 : Math.ceil(index - 0.01) - 1) * step
  return Math.min(Math.max(target, 0), Math.max(maxScroll, 0))
}

/**
 * 화살표의 세로 자리(띠 위끝부터). 띠 중 화면에 보이는 부분의 가운데다. 띠가 화면에 다 들면 띠 가운데, 화면보다 길면 화면 가운데다.
 *
 * @param top 화면 위끝에서 띠 위끝까지
 * @param height 띠 높이
 * @param viewportHeight 화면 높이
 */
export function arrowTop(top: number, height: number, viewportHeight: number): number {
  const visibleTop = Math.max(top, 0)
  const visibleBottom = Math.min(top + height, viewportHeight)
  const center = visibleBottom > visibleTop ? (visibleTop + visibleBottom) / 2 - top : height / 2
  return Math.min(Math.max(center - ARROW_SIZE / 2, 0), Math.max(height - ARROW_SIZE, 0))
}

function Arrow({
  icon: Icon,
  label,
  side,
  offset,
  top,
  disabled,
  onClick,
}: {
  readonly icon: LucideIcon
  readonly label: string
  readonly side: 'left' | 'right'
  /** 띠 끝에서 화살표 바깥 끝까지 */
  readonly offset: number
  readonly top: number
  readonly disabled: boolean
  readonly onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{ top, [side]: -offset }}
      // 바탕만 반투명이라 화살표가 칸 위에 와도 뒤의 칸이 비친다. 다크는 바탕을 밝혀 꺾쇠가 묻히지 않게 한 단계 진한 글자색이다.
      className="pointer-events-auto absolute flex size-10 items-center justify-center rounded-full bg-text/8 text-text-subtle enabled:hover:bg-text/15 disabled:opacity-35 dark:bg-text/25 dark:text-text-muted dark:enabled:hover:bg-text/35"
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}

/**
 * 가로로 넘기는 띠와 그 양옆의 둥근 화살표. 파티 스케줄 보드와 today 남은 스케줄 세로 열이 함께 쓴다.
 *
 * 화살표가 한 칸씩 넘기고, 트랙패드로 가로로 밀어도 넘어간다. 스크롤 막대는 숨긴다. 더 갈 수 없는 쪽 화살표는 흐리게 막힌다. 화살표는
 * 띠 중 화면에 보이는 부분의 가운데에 선다. 웹에서는 마우스로 가로로 넘기기 어려워 화살표를 둔다. 창이 좁아 판 바깥에 화살표가 다 들지
 * 않으면 판 끝에 반쯤 걸친다. 바깥에 그대로 두면 화면 밖에서 잘린다.
 *
 * 넘기는 상자는 그 밖으로 나온 그림을 자른다. 그래서 넘길 칸이 없으면(`arrows` 가 거짓) 넘기는 상자로 두지 않고, 칸 위로 그림이 나오면
 * `bleedTop` 만큼 띠를 위로 넓힌다. 넓힌 곳은 누름을 받지 않아 그 아래에 있는 것이 눌린다.
 *
 * @example
 * <SideScroller labels={{ prev: '앞 날', next: '뒤 날' }} stepOf={() => LANE_STEP} startKey={weekKey} className="flex gap-2">
 *   {lanes}
 * </SideScroller>
 */
export function SideScroller({
  labels,
  stepOf,
  startScroll,
  startKey,
  arrows = true,
  inset = 0,
  bleedTop = 0,
  className,
  children,
}: {
  readonly labels: { readonly prev: string; readonly next: string }
  /** 화살표 한 번에 넘기는 폭. 칸 하나와 사이다 */
  readonly stepOf: (track: HTMLElement) => number
  /** `startKey` 가 바뀔 때 띠를 넘겨 둘 자리. 없으면 처음이다 */
  readonly startScroll?: (maxScroll: number) => number
  readonly startKey?: string
  /** 넘길 칸이 없으면 화살표를 두지 않는다 */
  readonly arrows?: boolean
  /** 띠 끝에서 띠를 담은 판 끝까지. 화살표를 판 끝에서 재서 띠가 판 안쪽에 있어도 다른 화면과 같은 자리에 선다 */
  readonly inset?: number
  /** 칸 위끝 위로 그림이 나오는 높이 */
  readonly bleedTop?: number
  /** 띠 안의 칸 배치(`flex` 와 사이) */
  readonly className: string
  readonly children: ReactNode
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const [top, setTop] = useState(0)
  const [outside, setOutside] = useState(OUTER_OFFSET)
  const bleed = arrows ? bleedTop : 0

  const readEdges = useCallback(() => {
    const track = trackRef.current
    if (track === null) return
    const max = track.scrollWidth - track.clientWidth
    const start = track.scrollLeft <= 1
    const end = track.scrollLeft >= max - 1
    // 페이지를 내릴 때마다 불리므로 바뀐 때만 다시 그린다.
    setEdges((now) => (now.start === start && now.end === end ? now : { start, end }))
  }, [])

  // 칸이 늘거나 줄어도 띠의 크기는 그대로라 크기 감시로는 넘길 폭이 바뀐 것을 모른다. 그릴 때마다 다시 잰다.
  useEffect(readEdges)

  // `startKey` 가 바뀔 때만 처음 자리로 넘긴다. 같은 열쇠로 다시 그릴 때는 사용자가 넘긴 자리를 둔다.
  useLayoutEffect(() => {
    const track = trackRef.current
    if (track === null) return
    track.scrollLeft = startScroll?.(track.scrollWidth - track.clientWidth) ?? 0
    readEdges()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey])

  // 페이지를 내리거나 창 크기가 바뀌거나 칸이 늘어 띠 높이가 바뀌면 화살표 자리를 다시 잰다.
  useEffect(() => {
    const frame = frameRef.current
    if (frame === null) return
    const place = () => {
      const rect = frame.getBoundingClientRect()
      setTop(arrowTop(rect.top + bleed, rect.height - bleed, window.innerHeight) + bleed)
      const page = (frame.closest('[data-frame]') ?? document.documentElement).getBoundingClientRect()
      // 화면 캔버스는 장면을 줄여 그린다. 줄이기 전의 폭으로 되돌려 잰다.
      const scale = rect.width / frame.offsetWidth
      const room = Math.min(rect.left - page.left, page.right - rect.right) / scale - inset
      setOutside(room >= OUTER_OFFSET ? OUTER_OFFSET : EDGE_OFFSET)
      readEdges()
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(frame)
    window.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [readEdges, bleed, inset])

  function step(direction: -1 | 1): void {
    const track = trackRef.current
    if (track === null) return
    track.scrollTo({ left: stepScroll(track.scrollLeft, direction, track.scrollWidth - track.clientWidth, stepOf(track)), behavior: 'smooth' })
  }

  return (
    <div ref={frameRef} style={bleed > 0 ? { marginTop: -bleed, pointerEvents: 'none' } : undefined} className="relative">
      <div
        ref={trackRef}
        onScroll={readEdges}
        style={bleed > 0 ? { paddingTop: bleed } : undefined}
        className={`${arrows ? 'overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : ''} ${
          bleed > 0 ? '[&>*]:pointer-events-auto' : ''
        } ${className}`}
      >
        {children}
      </div>
      {arrows ? (
        <>
          <Arrow icon={ChevronLeft} label={labels.prev} side="left" offset={outside + inset} top={top} disabled={edges.start} onClick={() => step(-1)} />
          <Arrow icon={ChevronRight} label={labels.next} side="right" offset={outside + inset} top={top} disabled={edges.end} onClick={() => step(1)} />
        </>
      ) : null}
    </div>
  )
}
