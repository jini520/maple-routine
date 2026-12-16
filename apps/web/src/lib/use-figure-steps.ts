'use client'

import { figureFrames, planFigureSteps, type FigureStep } from '@maple-routine/core/features/figure-motion/steps'
import { lookFrameKey, lookFrameUrl } from '@maple-routine/core/lib/character-look'
import type { FigureMotion, LookAction, LookFrame } from '@maple-routine/core/types/figure-motion'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { lookFrameCache } from '../native/adapters/look-frame-cache'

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
 * 그림을 전부 받아 그릴 `blob:` 주소를 내는 훅. 하나라도 못 받으면 다시 받는 때까지 `null` 이다.
 *
 * 다시 받는 때는 3초 뒤의 한 번과, 그 뒤로 탭이 다시 보일 때마다다. 앱의 포그라운드 복귀와 같다. 그 뒤를 탭 복귀로 미루는 것은 네트워크가
 * 없는 동안 요청을 되풀이하지 않으려는 것이다.
 *
 * @param imageUrl 캐릭터 그림 주소. `null` 이면 받지 않는다
 * @param frames 받을 그림. 목록이 같으면 다시 받지 않는다
 * @returns 프레임 열쇠(`lookFrameKey`)마다의 `blob:` 주소. 다 받기 전이면 `null`
 */
export function useLookFrames(imageUrl: string | null, frames: readonly LookFrame[]): ReadonlyMap<string, string> | null {
  const key = imageUrl === null ? null : `${imageUrl}#${frames.map(lookFrameKey).join(',')}`
  // 열쇠가 같으면 같은 그림들이다. 부르는 쪽이 목록을 새로 만들어도 다시 받지 않는다.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableFrames = useMemo(() => frames, [key])
  const [ready, setReady] = useState<{ key: string; sources: ReadonlyMap<string, string> } | null>(null)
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

    // 못 받는 동안은 기본 그림 한 장으로 선다. 알릴 일이 아니다.
    const settle = (loaded: ReadonlyMap<string, string> | null): void => {
      if (cancelled) return
      if (loaded === null) {
        failed.current = true
        if (delayedRetryUsed.current) return
        delayedRetryUsed.current = true
        timer = setTimeout(retry, RETRY_DELAY_MS)
        return
      }
      failed.current = false
      delayedRetryUsed.current = false
      setReady({ key, sources: new Map(stableFrames.map((frame, index) => [lookFrameKey(frame), loaded.get(urls[index] ?? '') ?? ''])) })
    }
    void lookFrameCache
      .load(urls)
      .catch(() => null)
      .then(settle)

    return () => {
      cancelled = true
      if (timer !== null) clearTimeout(timer)
    }
  }, [imageUrl, key, stableFrames, attempt, retry])

  useEffect(() => {
    if (visible && failed.current) retry()
  }, [visible, retry])

  return key !== null && ready?.key === key ? ready.sources : null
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
 * 고른 행동을 이어 가는 훅. 앱 위젯과 같은 계획(`planFigureSteps`)을 같은 차례로 잇는다.
 *
 * @param running 움직여도 되면 참. 거짓이 되면 멈추고, 다시 참이 되면 처음부터 한다
 * @param motion 그 캐릭터가 고른 값
 * @returns 지금 그림. 멈춰 있으면 `step` 이 `null`
 */
export function useFigureSteps(running: boolean, motion: FigureMotion): FigureSteps {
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
    let current = nextPlan()
    let upcoming = nextPlan()
    let layers = layersOf([...current, ...upcoming])
    let index = 0
    let timer: ReturnType<typeof setTimeout>

    const advance = (): void => {
      if (index >= current.length) {
        current = upcoming
        upcoming = nextPlan()
        layers = layersOf([...current, ...upcoming])
        index = 0
      }
      const step = current[index]
      index += 1
      if (step === undefined) return
      setState({ step, layers })
      timer = setTimeout(advance, step.ms)
    }

    timer = setTimeout(advance, 0)
    return () => clearTimeout(timer)
  }, [running, stableMotion])

  return running ? state : STOPPED
}

/**
 * 고른 값의 그림을 받아 그릴 주소를 내는 훅. 조회 불가거나 움직임 줄이기면 받지 않는다.
 *
 * @param imageUrl 캐릭터 그림 주소
 * @param motion 고른 값
 * @param unavailable 조회 불가면 참
 */
export function useFigureFrames(imageUrl: string, motion: FigureMotion, unavailable: boolean): ReadonlyMap<string, string> | null {
  const reduceMotion = useReducedMotion()
  const motionKey = JSON.stringify(motion)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const frames = useMemo(() => figureFrames(motion), [motionKey])
  return useLookFrames(unavailable || reduceMotion ? null : imageUrl, frames)
}

/**
 * 페이지에 한 번, 추적 캐릭터의 지금 그림 주소로 받지 않은 그림을 브라우저에서 지우는 훅. 외형이 바뀔 때마다 옛 그림이 쌓이지 않게 한다.
 *
 * @param imageUrls 추적 캐릭터마다의 지금 그림 주소. 아직 다 모르면 `null` 이고 지우지 않는다. 일부만 알 때 지우면 다른 캐릭터의 그림까지 지운다
 */
export function usePruneLookFrames(imageUrls: readonly string[] | null): void {
  const done = useRef(false)
  useEffect(() => {
    if (imageUrls === null || done.current) return
    done.current = true
    void lookFrameCache.prune(imageUrls)
  }, [imageUrls])
}
