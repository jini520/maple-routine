'use client'

import { figureFrames, planFigureSteps, type FigureStep } from '@maple-routine/core/features/figure-motion/steps'
import { lookFrameKey, lookFrameUrl } from '@maple-routine/core/lib/character-look'
import type { FigureMotion, LookAction, LookFrame } from '@maple-routine/core/types/figure-motion'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { lookFramePreloader } from '../native/adapters/web-look-frame-preload'

/** 못 받은 뒤 한 번 더 받기까지 기다리는 시간(ms). 앱과 같은 값이다 */
const RETRY_DELAY_MS = 3000

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function subscribeVisibility(listener: () => void): () => void {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

/** 탭이 보이는가. 정적 HTML 을 굽는 동안에는 보인다고 친다 */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === 'visible',
    () => true,
  )
}

function subscribeReducedMotion(listener: () => void): () => void {
  const media = window.matchMedia(REDUCED_MOTION_QUERY)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

/** 브라우저의 움직임 줄이기가 켜져 있는가 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  )
}

/**
 * 그림을 받아 보고 정상 그림만 고르는 훅. 넥슨이 빈 그림(회색 그림 표시)으로 넘긴 장은 빠진다.
 *
 * 빈 그림이 하나라도 있으면 3초 뒤에 한 번, 그 뒤로는 탭이 다시 보일 때마다 다시 받아 본다. 앱의 포그라운드 복귀와 같다. 그 뒤를 탭 복귀로
 * 미루는 것은 네트워크가 없는 동안 요청을 되풀이하지 않으려는 것이다. 정상으로 받은 장은 다시 받지 않는다.
 *
 * @param imageUrl 캐릭터 그림 주소. `null` 이면 받지 않는다
 * @param frames 받아 볼 그림. 열쇠가 같으면 다시 받지 않는다
 * @returns 정상 그림의 열쇠(`lookFrameKey`). 받아 보기 전이면 `null`
 */
export function useGoodLookFrames(imageUrl: string | null, frames: readonly LookFrame[]): ReadonlySet<string> | null {
  const key = imageUrl === null ? null : `${imageUrl}#${frames.map(lookFrameKey).join(',')}`
  // 열쇠가 같으면 같은 그림들이다. 부르는 쪽이 목록을 새로 만들어도 다시 받지 않는다.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableFrames = useMemo(() => frames, [key])
  const [result, setResult] = useState<{ key: string; good: ReadonlySet<string> } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const failed = useRef(false)
  const delayedRetryUsed = useRef(false)
  const visible = usePageVisible()

  const retry = useCallback(() => {
    failed.current = false
    setAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    if (imageUrl === null || key === null) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const urls = stableFrames.map((frame) => lookFrameUrl(imageUrl, frame))

    // 빈 그림인 장은 그리지 않을 뿐 알릴 일이 아니다.
    const settle = (goodUrls: ReadonlySet<string>): void => {
      if (cancelled) return
      setResult({ key, good: new Set(stableFrames.filter((_, index) => goodUrls.has(urls[index] ?? '')).map(lookFrameKey)) })
      if (goodUrls.size >= urls.length) {
        failed.current = false
        delayedRetryUsed.current = false
        return
      }
      failed.current = true
      if (delayedRetryUsed.current) return
      delayedRetryUsed.current = true
      timer = setTimeout(retry, RETRY_DELAY_MS)
    }
    void lookFramePreloader
      .check(urls)
      .catch(() => new Set<string>())
      .then(settle)

    return () => {
      cancelled = true
      if (timer !== null) clearTimeout(timer)
    }
  }, [imageUrl, key, stableFrames, attempt, retry])

  useEffect(() => {
    if (visible && failed.current) retry()
  }, [visible, retry])

  return key !== null && result?.key === key ? result.good : null
}

/** 지금 그림과, 깔아 둘 그림들 */
export interface FigureSteps {
  readonly step: FigureStep | null
  /** 이번 계획과 다음 계획이 쓰는 그림. 다음 것을 미리 깔아야 넘어갈 때 깜빡이지 않는다 */
  readonly layers: readonly LookFrame[]
}

const STOPPED: FigureSteps = { step: null, layers: [] }

function layersOf(steps: readonly FigureStep[]): LookFrame[] {
  return [...new Map(steps.map((step) => [lookFrameKey(step.frame), step.frame])).values()]
}

/**
 * 고른 행동을 이어 가는 훅. 앱 위젯과 같은 계획(`planFigureSteps`)을 같은 차례로 잇는다. 정상 그림이 아닌 차례는 그 시간 동안 앞의 정상
 * 그림을 그대로 둔다. 넥슨의 빈 그림이 차례마다 깜빡이지 않게 하려는 것이다.
 *
 * @param running 움직여도 되면 참. 거짓이 되면 멈추고, 다시 참이 되면 처음부터 한다
 * @param motion 그 캐릭터가 고른 값
 * @param good 정상 그림의 열쇠(`useGoodLookFrames`)
 * @returns 지금 그림과 깔아 둘 정상 그림. 멈춰 있거나 아직 정상 그림 차례가 오지 않았으면 `step` 이 `null`
 */
export function useFigureSteps(running: boolean, motion: FigureMotion, good: ReadonlySet<string>): FigureSteps {
  const motionKey = JSON.stringify(motion)
  const stableMotion = useMemo(() => JSON.parse(motionKey) as FigureMotion, [motionKey])
  const [state, setState] = useState<FigureSteps>(STOPPED)

  useEffect(() => {
    if (!running) return

    let last: LookAction | null = null
    const nextPlan = (): FigureStep[] => {
      const plan = planFigureSteps(stableMotion, last, Math.random)
      last = plan.action
      return plan.steps
    }
    const goodLayersOf = (steps: readonly FigureStep[]) => layersOf(steps).filter((frame) => good.has(lookFrameKey(frame)))
    let current = nextPlan()
    let upcoming = nextPlan()
    let layers = goodLayersOf([...current, ...upcoming])
    let index = 0
    let timer: ReturnType<typeof setTimeout>

    const advance = (): void => {
      if (index >= current.length) {
        current = upcoming
        upcoming = nextPlan()
        layers = goodLayersOf([...current, ...upcoming])
        index = 0
      }
      const step = current[index]
      index += 1
      if (step === undefined) return
      // 정상 그림이 아닌 차례는 그리지 않아 앞의 정상 그림이 그대로 남는다.
      if (good.has(lookFrameKey(step.frame))) setState({ step, layers })
      timer = setTimeout(advance, step.ms)
    }

    timer = setTimeout(advance, 0)
    return () => {
      clearTimeout(timer)
      setState(STOPPED)
    }
  }, [running, stableMotion, good])

  return running ? state : STOPPED
}

/**
 * 고른 값의 그림을 받아 보고 정상 그림을 내는 훅. 조회 불가거나 움직임 줄이기면 받지 않는다.
 *
 * @param imageUrl 캐릭터 그림 주소
 * @param motion 고른 값
 * @param unavailable 조회 불가면 참
 */
export function useFigureFrames(imageUrl: string, motion: FigureMotion, unavailable: boolean): ReadonlySet<string> | null {
  const reduceMotion = useReducedMotion()
  const motionKey = JSON.stringify(motion)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const frames = useMemo(() => figureFrames(motion), [motionKey])
  return useGoodLookFrames(unavailable || reduceMotion ? null : imageUrl, frames)
}
