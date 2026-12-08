import { useCallback, useEffect, useRef, useState } from 'react'

import { useReturnToForeground } from './useReturnToForeground'

/** 못 받은 뒤 한 번 더 받기까지 기다리는 시간(ms). */
export const RETRY_DELAY_MS = 3000

export interface RetryAfterFailure {
  /** 다시 받을 때마다 1씩 느는 값. 그림의 `key` 나 받기 효과의 의존성으로 쓴다. */
  attempt: number
  /** 못 받았을 때 부르는 함수. */
  onFailure: () => void
  /** 받았을 때 부르는 함수. 받은 뒤에는 앱이 포그라운드로 돌아와도 다시 받지 않는다. */
  onSuccess: () => void
}

/**
 * 못 받은 그림을 다시 받는 때를 내는 훅. 3초 뒤의 한 번과, 그 뒤로 앱이 포그라운드로 돌아올 때마다.
 *
 * 그 뒤를 돌아올 때로 미루는 것은 네트워크가 없는 동안 요청을 되풀이하지 않으려는 것이다.
 *
 * @example
 * const retry = useRetryAfterFailure()
 * return <Image key={retry.attempt} onError={retry.onFailure} onLoad={retry.onSuccess} />
 */
export function useRetryAfterFailure(): RetryAfterFailure {
  const [attempt, setAttempt] = useState(0)
  const failed = useRef(false)
  const delayedRetryUsed = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }, [])

  const retry = useCallback(() => {
    clearTimer()
    failed.current = false
    setAttempt((value) => value + 1)
  }, [clearTimer])

  const onFailure = useCallback(() => {
    failed.current = true
    if (delayedRetryUsed.current) return
    delayedRetryUsed.current = true
    timer.current = setTimeout(retry, RETRY_DELAY_MS)
  }, [retry])

  const onSuccess = useCallback(() => {
    clearTimer()
    failed.current = false
    delayedRetryUsed.current = false
  }, [clearTimer])

  const onReturn = useCallback(() => {
    if (failed.current) retry()
  }, [retry])
  useReturnToForeground(onReturn)

  useEffect(() => clearTimer, [clearTimer])

  return { attempt, onFailure, onSuccess }
}
