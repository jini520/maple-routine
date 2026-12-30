'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** 바닥 고정 영역의 높이. `globals.css` 가 문서 끝 여백과 가방 단추의 자리에 쓴다 */
const BOTTOM_DOCK_HEIGHT_PROPERTY = '--bottom-dock-height'

/**
 * 좁은 폭 페이지의 바닥 고정 영역. 앱처럼 화면 아래에 붙어 구르지 않고, 페이지의 주 버튼을 담는다. 바탕 위쪽에 그림자를 둔다.
 *
 * 높이를 재서 폭 구간 상자(`<html data-frame>`)에 적는다. `globals.css` 의 `[data-bottom-dock]` 규칙이 그 높이로 문서 끝에 여백을 두고 가방
 * 단추를 영역 위로 올린다. 담는 버튼 수가 페이지와 단계마다 달라 높이를 정해 둘 수 없다.
 *
 * @example <BottomDock><Button variant="primary" onClick={save} className="h-[52px] w-full">저장</Button></BottomDock>
 */
export function BottomDock({
  className = 'bg-bg',
  children,
}: {
  /** 바탕색과 안의 배치 */
  readonly className?: string
  readonly children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const dock = ref.current
    const frame = dock?.closest<HTMLElement>('[data-frame]')
    if (dock === null || frame === null || frame === undefined) return
    const write = () => frame.style.setProperty(BOTTOM_DOCK_HEIGHT_PROPERTY, `${dock.offsetHeight}px`)
    write()
    const observer = new ResizeObserver(write)
    observer.observe(dock)
    return () => {
      observer.disconnect()
      frame.style.removeProperty(BOTTOM_DOCK_HEIGHT_PROPERTY)
    }
  }, [])

  return (
    <div
      ref={ref}
      data-bottom-dock
      className={`fixed inset-x-0 bottom-0 z-20 flex flex-col pt-3 pr-[calc(1rem+var(--scrollbar-gap))] pb-4 pl-4 shadow-[0_-6px_16px_rgba(0,0,0,0.08)] ${className}`}
    >
      {children}
    </div>
  )
}
