'use client'

import { useOverFrameStore } from '@maple-routine/core/features/over-frame/store'
import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { FACE_AVATAR_SIZE, faceCropStyle, overFrameCropStyle, overFrameMask } from '@maple-routine/core/lib/face-crop'
import { AlertTriangle } from 'lucide-react'
import type { CSSProperties } from 'react'

import { imageSrc } from '../../lib/image-ref'

/** 그림 모르는 캐릭터의 실루엣(180 × 180)에서 머리와 어깨까지 잡는 상자 */
const SILHOUETTE = { size: 180, centerX: 86, centerY: 95, crop: 60 } as const

type CropStyle = ReturnType<typeof faceCropStyle>

function imageStyle(crop: CropStyle, blurred: boolean, size: number): CSSProperties {
  return {
    position: 'absolute',
    width: crop.width,
    height: crop.height,
    left: crop.left,
    top: crop.top,
    maxWidth: 'none',
    transform: crop.transform === undefined ? undefined : 'scaleX(-1)',
    // 조회할 수 없는 캐릭터는 흐린다. 얼굴 지름의 5% 이고 1.2 보다 작게 하지 않는다.
    filter: blurred ? `blur(${Math.max(size * 0.05, 1.2)}px)` : undefined,
  }
}

/** 원 안의 덮개. 그림을 모르면 실루엣, 조회할 수 없으면 경고 표시다 */
function InnerCover({
  imageUrl,
  unavailable,
  size,
  mirrored,
}: {
  readonly imageUrl: string | null
  readonly unavailable: boolean
  readonly size: number
  /** 실루엣만 뒤집는다. 원본이 넥슨 그림처럼 왼쪽을 본다 */
  readonly mirrored: boolean
}) {
  const silhouette = unknownCharacterAsset()
  const scale = size / SILHOUETTE.crop
  // 뒤집기는 요소의 중심을 축으로 돌아 원본 x 가 `180 - x` 로 간다.
  const centerX = mirrored ? SILHOUETTE.size - SILHOUETTE.centerX : SILHOUETTE.centerX
  return (
    <>
      {imageUrl === null ? (
        // 바탕은 테마와 상관없이 어두운 남색이다. 밝은 바탕에서는 흰 실루엣이 보이지 않는다.
        <span className="absolute inset-0 bg-[linear-gradient(135deg,#19223d,#333f63)]">
          {silhouette === null ? null : (
            <img
              src={imageSrc(silhouette)}
              alt=""
              style={{
                position: 'absolute',
                maxWidth: 'none',
                width: SILHOUETTE.size * scale,
                height: SILHOUETTE.size * scale,
                left: size / 2 - centerX * scale,
                top: size / 2 - SILHOUETTE.centerY * scale,
                transform: mirrored ? 'scaleX(-1)' : undefined,
              }}
            />
          )}
        </span>
      ) : null}
      {unavailable ? (
        <span role="img" aria-label="조회 불가" className="absolute inset-0 flex items-center justify-center">
          <span className="absolute inset-0 bg-rise-soft opacity-70" />
          <AlertTriangle size={size * 0.62} strokeWidth={2.25} className="relative text-rise" aria-hidden="true" />
        </span>
      ) : null}
    </>
  )
}

/**
 * 캐릭터 얼굴 원. 넥슨의 300 × 300 전신 그림에서 얼굴만 잘라 그린다. 앱의 `CharacterAvatar` 와 같은 크롭 표(`lib/face-crop`)를 쓴다.
 *
 * `overFrame` 이면 머리를 원 밖으로 그린다. 원 위로 지름만큼, 양옆으로 지름만큼 넓힌 네모와 원을 합친 마스크로 자른다. 사용자가 오버
 * 프레임을 끄면 원 안에만 그린다. 그림이 없거나 조회할 수 없으면 원 안에만 덮개를 둔다.
 *
 * @example <CharacterFace imageUrl={view.imageUrl} name={view.name} overFrame mirrored />
 */
export function CharacterFace({
  imageUrl,
  name,
  size = FACE_AVATAR_SIZE,
  overFrame = false,
  mirrored = false,
  unavailable = false,
}: {
  readonly imageUrl: string | null
  readonly name: string
  readonly size?: number
  readonly overFrame?: boolean
  readonly mirrored?: boolean
  readonly unavailable?: boolean
}) {
  const overFrameEnabled = useOverFrameStore((state) => state.enabled)
  const over = overFrame && overFrameEnabled && imageUrl !== null

  if (over) {
    const frame = overFrameMask(size)
    const circle = frame.circle
    const mask = [
      `linear-gradient(#000,#000) 0 0 / ${frame.upper.width}px ${frame.upper.height}px no-repeat`,
      `radial-gradient(circle ${circle.size / 2}px at ${circle.left + circle.size / 2}px ${circle.top + circle.size / 2}px, #000 99%, transparent 100%)`,
    ].join(', ')
    return (
      // 원 밖의 머리가 옆 버튼에 걸려도 그 자리의 누름은 그쪽이 받는다.
      <span className="pointer-events-none relative z-[1] block shrink-0 rounded-full" style={{ width: size, height: size }}>
        {/* 마스크는 보이는 모양만 자르고 레이아웃 영역은 그대로 둔다. 상자 밖으로 나간 그림이 스크롤 상자의 스크롤 높이를 늘리지 않게 상자에서도 자른다. */}
        <span
          className="absolute block overflow-hidden"
          style={{ left: frame.left, top: frame.top, width: frame.width, height: frame.height, mask, WebkitMask: mask }}
        >
          <img src={imageUrl} alt={name} style={imageStyle(overFrameCropStyle(size, 1, mirrored), unavailable, size)} />
        </span>
        {unavailable ? (
          <span className="absolute inset-0 overflow-hidden rounded-full">
            <InnerCover imageUrl={imageUrl} unavailable size={size} mirrored={mirrored} />
          </span>
        ) : null}
      </span>
    )
  }

  return (
    <span className="relative block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size }}>
      {imageUrl === null ? null : (
        <img src={imageUrl} alt={name} style={imageStyle(faceCropStyle(size, 1, mirrored), unavailable, size)} />
      )}
      <InnerCover imageUrl={imageUrl} unavailable={unavailable} size={size} mirrored={mirrored} />
    </span>
  )
}
