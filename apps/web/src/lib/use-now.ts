'use client'

import { useEffect, useState } from 'react'

/**
 * `intervalMs` 마다 바뀌는 지금(epoch ms). 초기화까지 남은 시간처럼 렌더 없이도 흘러야 하는 값이 쓴다.
 *
 * @example const nowMs = useNowMs(1000)
 */
export function useNowMs(intervalMs: number): number {
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return nowMs
}
