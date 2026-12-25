'use client'

import { useLayoutEffect, useRef, useState } from 'react'

/**
 * 요소의 폭을 재는 훅. 처음 그릴 때는 `fallback` 이고, 붙은 뒤 폭이 바뀔 때마다 다시 잰다. 차트처럼 폭으로 좌표를 내는 그림이 쓴다.
 *
 * 폭 0 은 세지 않고 전의 폭을 둔다. 좁은 폭의 인벤토리가 열린 동안 가려진 페이지가 0 으로 재지고, 그 폭으로 그려 두면 다시 보일 때 한 번
 * 흔들린다.
 *
 * @example const [chartRef, width] = useElementWidth<HTMLDivElement>(560)
 */
export function useElementWidth<T extends HTMLElement>(fallback: number): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    const measure = () => {
      if (element.clientWidth > 0) setWidth(element.clientWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}
