'use client'

import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { lookFrameKey, lookFrameUrl } from '@maple-routine/core/lib/character-look'
import { FIGURE_BOX, figureCropStyle } from '@maple-routine/core/lib/figure-crop'
import type { FigureMotion, LookFrame } from '@maple-routine/core/types/figure-motion'

import { imageSrc } from '../../lib/image-ref'
import { useFigureFrames, useFigureSteps, useGoodLookFrames, usePageVisible, type FigureSteps } from '../../lib/use-figure-steps'

/** 전신 그림 자리. today 인사 줄 시안의 128 × 116 이다 */
export const FIGURE_WIDTH = 128
export const FIGURE_HEIGHT = 116
const FIGURE_SCALE = FIGURE_HEIGHT / FIGURE_BOX.height
/** 칸을 아래로 내리는 거리(그림 px). 넥슨 그림의 캐릭터는 칸 바닥에 붙어 서서, 칸 그대로면 머리 위만 빈다. 앱 대표 카드와 같은 값이다 */
const FIGURE_DROP = 10
/** 칸 폭(116 × 배율)을 그림 자리 폭(128)에 맞추느라 양옆으로 비켜 놓는 거리 */
const SIDE_SHIFT = (FIGURE_BOX.width * FIGURE_SCALE - FIGURE_WIDTH) / 2

function cropStyle(known: boolean) {
  const crop = figureCropStyle(FIGURE_SCALE, known)
  return { width: crop.width, height: crop.height, left: crop.left - SIDE_SHIFT, top: crop.top - FIGURE_DROP * FIGURE_SCALE }
}

const NO_FRAMES: readonly LookFrame[] = []
const NO_GOOD: ReadonlySet<string> = new Set()

/** 넥슨 전신 그림이나 흰 실루엣 한 장. 다 받기 전 · 멈춘 동안 · 조회 불가일 때 선다 */
function StillFigure({ name, imageUrl, unavailable }: { readonly name: string; readonly imageUrl: string; readonly unavailable: boolean }) {
  const silhouette = unknownCharacterAsset()
  const src = unavailable ? (silhouette === null ? null : imageSrc(silhouette)) : imageUrl
  return src === null ? null : <img src={src} alt={name} className="absolute max-w-none" style={cropStyle(!unavailable)} />
}

/** 받아 둔 정상 그림 전부를 겹쳐 깔고 지금 칸만 보인다. 주소를 그때 바꾸면 그림을 다시 그리는 동안 깜빡인다 */
function MovingFigure({ name, imageUrl, steps }: { readonly name: string; readonly imageUrl: string; readonly steps: FigureSteps }) {
  if (steps.step === null) return null
  const shownKey = lookFrameKey(steps.step.frame)
  return (
    <span className="absolute inset-0" style={{ transform: `translateY(${-steps.step.liftPx}px)` }}>
      {steps.layers.map((frame, index) => {
        const key = lookFrameKey(frame)
        return (
          <img
            key={key}
            src={lookFrameUrl(imageUrl, frame)}
            alt={index === 0 ? name : ''}
            className="absolute max-w-none"
            style={{ ...cropStyle(true), opacity: key === shownKey ? 1 : 0 }}
          />
        )
      })}
    </span>
  )
}

/**
 * 대표 캐릭터의 전신 그림. 인사 줄과 동작 창의 미리보기가 같은 크기로 쓴다. 고른 행동 · 표정의 그림을 받아 보고 앱 위젯처럼 움직이되,
 * 넥슨이 빈 그림으로 넘긴 차례는 앞의 정상 그림을 그대로 둔다. 받아 보기 전 · 정상 그림이 없을 때 · 탭이 안 보일 때 · 움직임 줄이기 ·
 * 조회 불가면 기본 그림 한 장으로 선다. 자리째 좌우를 뒤집어 캐릭터가 오른쪽 글자를 바라본다.
 *
 * @example <RepresentativeFigure name={view.name} imageUrl={view.imageUrl} unavailable={view.unavailable} motion={view.motion} prefetchAfterReady={SHEET_FRAMES} />
 */
export function RepresentativeFigure({
  name,
  imageUrl,
  unavailable,
  motion,
  prefetchAfterReady,
}: {
  readonly name: string
  readonly imageUrl: string
  readonly unavailable: boolean
  /** 고른 동작. 없으면 기본 그림 한 장으로 가만히 선다 */
  readonly motion?: FigureMotion
  /** 고른 조합을 다 받은 다음에 받아 둘 그림. 인사 줄이 동작 창의 칸 그림을 미리 받는다 */
  readonly prefetchAfterReady?: readonly LookFrame[]
}) {
  const good = useFigureFrames(imageUrl, motion ?? DEFAULT_FIGURE_MOTION, unavailable || motion === undefined)
  const visible = usePageVisible()
  useGoodLookFrames(good !== null && prefetchAfterReady !== undefined ? imageUrl : null, prefetchAfterReady ?? NO_FRAMES)
  const steps = useFigureSteps(good !== null && good.size > 0 && visible && !unavailable, motion ?? DEFAULT_FIGURE_MOTION, good ?? NO_GOOD)
  // 정상 그림 차례가 아직 오지 않았으면 기본 그림 한 장으로 선다.
  const moving = steps.step !== null

  return (
    <span className="pointer-events-none relative block shrink-0 -scale-x-100" style={{ width: FIGURE_WIDTH, height: FIGURE_HEIGHT }}>
      {moving ? (
        <MovingFigure name={name} imageUrl={imageUrl} steps={steps} />
      ) : (
        <StillFigure name={name} imageUrl={imageUrl} unavailable={unavailable} />
      )}
    </span>
  )
}
