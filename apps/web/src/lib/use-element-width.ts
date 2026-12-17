'use client'

import { useLayoutEffect, useRef, useState } from 'react'

/**
 * 요소의 폭을 재는 훅. 처음 그릴 때는 `fallback` 이고, 붙은 뒤 폭이 바뀔 때마다 다시 잰다. 차트처럼 폭으로 좌표를 내는 그림이 쓴다.
 *
 * @example const [chartRef, width] = useElementWidth<HTMLDivElement>(560)
 */
export function useElementWidth<T extends HTMLElement>(fallback: number): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}
