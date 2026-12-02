'use client'

import { useEffect, useRef } from 'react'

/** `<html>` 에 걸면 `globals.css` 의 `--pointer-cursor` 가 `none` 이 되어 손가락 커서 자리의 시스템 커서가 숨는 속성 */
export const LINK_CURSOR_ATTRIBUTE = 'data-link-cursor'
/** 프레임을 옆으로 이은 그림 한 장 */
export const LINK_CURSOR_SRC = '/cursors/link.png'
/** 프레임 한 장의 크기와 장 수. 애니메이션 `link-cursor` 가 넘기는 거리와 맞아야 한다 */
export const LINK_CURSOR_FRAME = { width: 32, height: 30, count: 2 } as const
/** 그림 왼쪽 위에서 손가락 끝까지. 이 점이 마우스 자리에 와야 누르는 곳이 어긋나지 않는다 */
export const LINK_CURSOR_HOTSPOT = { x: 1, y: 2 } as const

/** 마우스 자리를 다시 보는 일. 이 일 뒤에는 마우스를 움직이지 않아도 밑의 요소가 바뀔 수 있다 */
const RECHECK_EVENTS = ['click', 'keyup', 'scroll'] as const
const TRACK_EVENTS = ['pointermove', 'pointerover', 'pointerdown', 'pointerup'] as const

/**
 * 손가락 커서 자리에서 시스템 커서 대신 마우스를 따라다니는 움직이는 링크 커서. 레이아웃에 하나 둔다.
 *
 * 그림을 다 받으면 `<html>` 에 속성을 걸어 손가락 커서 자리의 시스템 커서를 숨기고, 마우스 밑 요소의 커서가 `none` 인 동안만 그림을 세운다.
 * 받기 전과 받지 못한 때는 속성을 걸지 않아 시스템 손가락 커서 그대로다.
 *
 * @example <LinkCursor />
 */
export function LinkCursor() {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const sprite = ref.current
    if (sprite === null) return
    const html = document.documentElement
    let x = 0
    let y = 0
    let tracking = false
    let frame = 0

    const hide = () => {
      sprite.style.display = 'none'
    }
    const showOver = (target: Element | null) => {
      if (target === null || getComputedStyle(target).cursor !== 'none') {
        hide()
        return
      }
      sprite.style.display = 'block'
      sprite.style.transform = `translate(${x - LINK_CURSOR_HOTSPOT.x}px, ${y - LINK_CURSOR_HOTSPOT.y}px)`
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
    const image = new Image()
    image.src = LINK_CURSOR_SRC
    image.decode().then(
      () => {
        if (!alive) return
        html.setAttribute(LINK_CURSOR_ATTRIBUTE, '')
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
      html.removeAttribute(LINK_CURSOR_ATTRIBUTE)
      for (const type of TRACK_EVENTS) document.removeEventListener(type, track)
      document.removeEventListener('pointerout', leave)
      for (const type of RECHECK_EVENTS) document.removeEventListener(type, recheck, { capture: true })
    }
  }, [])

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[100] motion-safe:animate-link-cursor"
      style={{
        display: 'none',
        width: LINK_CURSOR_FRAME.width,
        height: LINK_CURSOR_FRAME.height,
        backgroundImage: `url(${LINK_CURSOR_SRC})`,
        backgroundSize: `${LINK_CURSOR_FRAME.width * LINK_CURSOR_FRAME.count}px ${LINK_CURSOR_FRAME.height}px`,
        imageRendering: 'pixelated',
      }}
    />
  )
}
