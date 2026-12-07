'use client'

import { useEffect, useRef } from 'react'

/** `<html>` 에 걸면 `globals.css` 의 `--pointer-cursor` · `--move-cursor` 가 `none` 이 되어 그 자리의 시스템 커서가 숨는 속성 */
export const ANIMATED_CURSOR_ATTRIBUTE = 'data-animated-cursor'

/**
 * 그림 종류마다 프레임을 옆으로 이은 그림 한 장 · 프레임 한 장의 크기와 장 수 · 핫스팟. 종류 이름은 CSS 변수 `--animated-cursor` 의 값이다.
 * 프레임 크기와 장 수는 그 종류의 애니메이션(`globals.css`)이 넘기는 거리와 맞아야 한다. 핫스팟은 그림 왼쪽 위에서 가리키는 점까지이고, 이
 * 점이 마우스 자리에 와야 누르는 곳이 어긋나지 않는다.
 */
export const ANIMATED_CURSORS = {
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

function isKind(value: string): value is AnimatedCursorKind {
  return Object.hasOwn(ANIMATED_CURSORS, value)
}

/** 마우스 자리를 다시 보는 일. 이 일 뒤에는 마우스를 움직이지 않아도 밑의 요소가 바뀔 수 있다 */
const RECHECK_EVENTS = ['click', 'keyup', 'scroll'] as const
const TRACK_EVENTS = ['pointermove', 'pointerover', 'pointerdown', 'pointerup'] as const

/**
 * 손가락 · 잡기 커서 자리에서 시스템 커서 대신 마우스를 따라다니는 움직이는 커서. 레이아웃에 하나 둔다.
 *
 * 그림을 모두 받으면 `<html>` 에 속성을 걸어 그 자리의 시스템 커서를 숨기고, 마우스 밑 요소의 커서가 `none` 인 동안만 그 요소의
 * `--animated-cursor` 에 맞는 그림을 세운다. 받기 전과 받지 못한 때는 속성을 걸지 않아 시스템 커서 그대로다.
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

    const hide = () => {
      if (shown === null) return
      shown.style.display = 'none'
      shown = null
    }
    const showOver = (target: Element | null) => {
      const style = target === null ? null : getComputedStyle(target)
      const kind = style?.cursor === 'none' ? style.getPropertyValue('--animated-cursor').trim() : ''
      const sprite = isKind(kind) ? sprites.current[kind] : undefined
      if (!isKind(kind) || sprite === undefined) {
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
    const track = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        tracking = false
        hide()
        return
      }
      tracking = true
      x = event.clientX
      y = event.clientY
      showOver(event.target instanceof Element ? event.target : null)
    }
    const leave = (event: PointerEvent) => {
      if (event.relatedTarget !== null) return
      tracking = false
      hide()
    }
    const recheck = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (tracking) showOver(document.elementFromPoint(x, y))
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
        className={`pointer-events-none fixed top-0 left-0 z-[100] ${animation}`}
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
