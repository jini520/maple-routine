'use client'

import { useEffect, useState } from 'react'

import { useDemoNowMs } from './demo-stage'

/**
 * `intervalMs` 마다 바뀌는 지금(epoch ms). 초기화까지 남은 시간처럼 렌더 없이도 흘러야 하는 값이 쓴다. 튜토리얼의 데모 화면 안에서는 데모의
 * 지금이고 흐르지 않는다.
 *
 * @example const nowMs = useNowMs(1000)
 */
export function useNowMs(intervalMs: number): number {
  const demoNowMs = useDemoNowMs()
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return demoNowMs ?? nowMs
}
