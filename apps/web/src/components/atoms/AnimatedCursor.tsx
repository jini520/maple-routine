'use client'

import { useEffect, useRef } from 'react'

/** `<html>` 에 걸면 `globals.css` 의 `--pointer-cursor` · `--move-cursor` 가 `none` 이 되어 그 자리의 시스템 커서가 숨는 속성 */
export const ANIMATED_CURSOR_ATTRIBUTE = 'data-animated-cursor'

/** `<html>` 에 걸면 `globals.css` 의 `--default-cursor` · `--text-cursor` 도 `none` 이 되어 화면 끝 띠의 시스템 커서가 숨는 속성 */
export const CURSOR_EDGE_ATTRIBUTE = 'data-cursor-edge'

/**
 * Chrome 이 CSS 그림 커서를 시스템 커서로 바꾸는 자리보다 앞서 화면 끝 속성을 거는 거리(px). Chrome 은 마우스가 움직이면 커서를 먼저 정하고
 * 그다음 페이지에 알려, 바꾸는 자리에 들어간 뒤에 걸면 들어간 그 한 번은 시스템 커서가 보인다.
 */
const EDGE_LEAD = 16

/**
 * 그림 종류마다 프레임을 옆으로 이은 그림 한 장 · 프레임 한 장의 크기와 장 수 · 핫스팟. 종류 이름은 CSS 변수 `--animated-cursor` 의 값이다.
 * 프레임 크기와 장 수는 그 종류의 애니메이션(`globals.css`)이 넘기는 거리와 맞아야 한다. 핫스팟은 그림 왼쪽 위에서 가리키는 점까지이고, 이
 * 점이 마우스 자리에 와야 누르는 곳이 어긋나지 않는다. 기본 · 글자 칸(`arrow` · `text`)은 `globals.css` 의 CSS 커서와 그림 · 핫스팟이 같아야
 * Chrome 이 시스템 커서로 바꾸는 띠를 맞게 셈한다.
 */
export const ANIMATED_CURSORS = {
  arrow: {
    src: '/cursors/arrow.png',
    frame: { width: 25, height: 29, count: 1 },
    hotspot: { x: 0, y: 0 },
    animation: '',
  },
  text: {
    src: '/cursors/text.png',
    frame: { width: 11, height: 20, count: 1 },
    hotspot: { x: 4, y: 9 },
    animation: '',
  },
  link: {
    src: '/cursors/link.png',
    frame: { width: 32, height: 30, count: 2 },
    hotspot: { x: 1, y: 2 },
    animation: 'motion-safe:animate-link-cursor',
  },
  move: {
    src: '/cursors/move.png',
    frame: { width: 43, height: 36, count: 3 },
    hotspot: { x: 9, y: 10 },
    animation: 'motion-safe:animate-move-cursor',
  },
} as const

export type AnimatedCursorKind = keyof typeof ANIMATED_CURSORS

const KINDS = Object.keys(ANIMATED_CURSORS) as AnimatedCursorKind[]

/** 평소에는 브라우저가 CSS 커서로 그리고, 화면 끝 띠에서만 그림이 서는 종류 */
const EDGE_KINDS: ReadonlySet<AnimatedCursorKind> = new Set(['arrow', 'text'])

function isKind(value: string): value is AnimatedCursorKind {
  return Object.hasOwn(ANIMATED_CURSORS, value)
}

/**
 * 그 종류의 그림을 마우스 자리에 놓으면 Chrome 이 시스템 커서로 바꾸는 자리이거나 그 앞 `EDGE_LEAD` 안인지. Chrome 은 그림 사각형(마우스 자리
 * 빼기 핫스팟, 그림 크기)이 스크롤 막대를 뺀 화면 안에 다 들어오지 않으면 바꾼다. 그림이 뻗지 않는 쪽에는 띠가 없다.
 */
function nearEdge(kind: AnimatedCursorKind, x: number, y: number): boolean {
  const { frame, hotspot } = ANIMATED_CURSORS[kind]
  const { clientWidth, clientHeight } = document.documentElement
  const sides = [
    { reach: hotspot.x, room: x },
    { reach: hotspot.y, room: y },
    { reach: frame.width - hotspot.x, room: clientWidth - x },
    { reach: frame.height - hotspot.y, room: clientHeight - y },
  ]
  return sides.some(({ reach, room }) => reach > 0 && room < reach + EDGE_LEAD)
}

/**
 * 마우스 자리가 페이지 스크롤 막대나 그 요소의 스크롤 막대 위인지. 막대 위는 브라우저가 시스템 화살표를 그려, 그림을 세우면 커서가 둘이
 * 된다. 막대 폭은 바깥 폭에서 안쪽 폭과 테두리를 뺀 값이고, 1px 은 반올림 차이라 막대로 보지 않는다.
 */
function overScrollbar(element: Element | null, style: CSSStyleDeclaration | null, x: number, y: number): boolean {
  const html = document.documentElement
  if (x >= html.clientWidth || y >= html.clientHeight) return true
  if (!(element instanceof HTMLElement) || element === html || style === null) return false
  const box = element.getBoundingClientRect()
  const barWidth = element.offsetWidth - element.clientLeft - element.clientWidth - (parseFloat(style.borderRightWidth) || 0)
  const barHeight = element.offsetHeight - element.clientTop - element.clientHeight - (parseFloat(style.borderBottomWidth) || 0)
  const insideX = x - box.left - element.clientLeft - element.clientWidth
  const insideY = y - box.top - element.clientTop - element.clientHeight
  return (barWidth > 1 && insideX >= 0 && insideX < barWidth) || (barHeight > 1 && insideY >= 0 && insideY < barHeight)
}

/** 마우스 자리를 다시 보는 일. 이 일 뒤에는 마우스를 움직이지 않아도 밑의 요소가 바뀔 수 있다 */
const RECHECK_EVENTS = ['click', 'keyup', 'scroll'] as const
const TRACK_EVENTS = ['pointermove', 'pointerover', 'pointerdown', 'pointerup'] as const

/**
 * 손가락 · 잡기 커서 자리와 화면 끝 띠의 기본 · 글자 칸 커서 자리에서 시스템 커서 대신 마우스를 따라다니는 커서 그림. 레이아웃에 하나 둔다.
 *
 * 그림을 모두 받으면 `<html>` 에 속성을 걸어 손가락 · 잡기 자리의 시스템 커서를 숨긴다. 기본 · 글자 칸 자리는 Chrome 이 시스템 커서로 바꾸는
 * 띠에 다가오면 화면 끝 속성을 걸어 숨긴다. 마우스 밑 요소의 커서가 `none` 인 동안만 그 요소의 `--animated-cursor` 에 맞는 그림을 세운다.
 * 받기 전과 받지 못한 때는 속성을 걸지 않아 시스템 커서 그대로다.
 *
 * @example <AnimatedCursor />
 */
export function AnimatedCursor() {
  const sprites = useRef<Partial<Record<AnimatedCursorKind, HTMLSpanElement>>>({})

  useEffect(() => {
    const html = document.documentElement
    let x = 0
    let y = 0
    let tracking = false
    let frame = 0
    let shown: HTMLSpanElement | null = null
    let edge = false

    const hide = () => {
      if (shown === null) return
      shown.style.display = 'none'
      shown = null
    }
    const setEdge = (on: boolean) => {
      edge = on
      html.toggleAttribute(CURSOR_EDGE_ATTRIBUTE, on)
    }
    /** 마우스 밑 요소의 지금 스타일로 그림을 세우거나 숨기는 일. 화면 끝 속성을 바꾼 뒤에도 맞게 스타일을 부를 때마다 새로 읽는다 */
    const showOver = (target: Element | null) => {
      const style = target === null ? null : getComputedStyle(target)
      const kind = style?.cursor === 'none' ? style.getPropertyValue('--animated-cursor').trim() : ''
      const sprite = isKind(kind) ? sprites.current[kind] : undefined
      if (!isKind(kind) || sprite === undefined || overScrollbar(target, style, x, y)) {
        hide()
        return
      }
      if (sprite !== shown) {
        hide()
        sprite.style.display = 'block'
        shown = sprite
      }
      const { hotspot } = ANIMATED_CURSORS[kind]
      sprite.style.transform = `translate(${x - hotspot.x}px, ${y - hotspot.y}px)`
    }
    /**
     * 마우스 밑이 기본 · 글자 칸 자리면 띠에 다가왔는지로 화면 끝 속성을 걸거나 걷고 그림을 세우는 일. 손가락 · 잡기처럼 늘 그림인 자리는
     * 속성을 그대로 둔다. 띠 안의 단추를 지나며 걷으면 다시 띠의 기본 자리로 오는 첫 움직임에 시스템 커서가 보이기 때문이다.
     */
    const update = (target: Element | null) => {
      const kind = target === null ? '' : getComputedStyle(target).getPropertyValue('--animated-cursor').trim()
      const near = isKind(kind) && EDGE_KINDS.has(kind) ? nearEdge(kind, x, y) : edge
      if (near === edge) {
        showOver(target)
      } else if (near) {
        setEdge(true)
        showOver(target)
      } else {
        // 이 움직임의 커서는 Chrome 이 속성을 걷기 전에 정해 시스템 커서가 숨어 있다. 그림을 남겨 두고 다음 움직임에서 숨긴다.
        showOver(target)
        setEdge(false)
      }
    }
    const track = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        tracking = false
        hide()
        return
      }
      tracking = true
      x = event.clientX
      y = event.clientY
      update(event.target instanceof Element ? event.target : null)
    }
    const leave = (event: PointerEvent) => {
      if (event.relatedTarget !== null) return
      tracking = false
      hide()
    }
    const recheck = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (tracking) update(document.elementFromPoint(x, y))
      })
    }

    let alive = true
    const loads = KINDS.map((kind) => {
      const image = new Image()
      image.src = ANIMATED_CURSORS[kind].src
      return image.decode()
    })
    Promise.all(loads).then(
      () => {
        if (!alive) return
        html.setAttribute(ANIMATED_CURSOR_ATTRIBUTE, '')
        for (const type of TRACK_EVENTS) document.addEventListener(type, track, { passive: true })
        document.addEventListener('pointerout', leave, { passive: true })
        // 스크롤 이벤트는 부모로 올라가지 않아, 문서가 먼저 받는 단계(capture)에서 받는다.
        for (const type of RECHECK_EVENTS) document.addEventListener(type, recheck, { capture: true, passive: true })
      },
      () => {},
    )

    return () => {
      alive = false
      cancelAnimationFrame(frame)
      html.removeAttribute(ANIMATED_CURSOR_ATTRIBUTE)
      html.removeAttribute(CURSOR_EDGE_ATTRIBUTE)
      for (const type of TRACK_EVENTS) document.removeEventListener(type, track)
      document.removeEventListener('pointerout', leave)
      for (const type of RECHECK_EVENTS) document.removeEventListener(type, recheck, { capture: true })
    }
  }, [])

  return KINDS.map((kind) => {
    const { src, frame, animation } = ANIMATED_CURSORS[kind]
    return (
      <span
        key={kind}
        ref={(element) => {
          sprites.current[kind] = element ?? undefined
        }}
        aria-hidden="true"
        className={['pointer-events-none fixed top-0 left-0 z-[100]', animation].filter(Boolean).join(' ')}
        style={{
          display: 'none',
          width: frame.width,
          height: frame.height,
          backgroundImage: `url(${src})`,
          backgroundSize: `${frame.width * frame.count}px ${frame.height}px`,
          imageRendering: 'pixelated',
        }}
      />
    )
  })
}
