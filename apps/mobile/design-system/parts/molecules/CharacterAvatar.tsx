/**
 * 캐릭터 얼굴 원 molecule 의 브라우저 판. 300×300 전신 그림에서 얼굴만 확대해 자르는 계산은 앱과 같은 `lib/face-crop` 이다. 오버 프레임은
 * 앱이 RN 마스크로 자르는 두 조각(원 위의 네모 · 원)을 CSS `mask-image` 두 겹으로 자른다
 */
import type { CSSProperties } from 'react'

import { useOverFrameStore } from '@maple-routine/core/features/over-frame/store'
import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { faceCropStyle, overFrameCropStyle, overFrameMask } from '@maple-routine/core/lib/face-crop'

import {
  BACKDROP_GRADIENT,
  ICON_RATIO,
  SILHOUETTE_CROP,
  SILHOUETTE_SIZE,
  blurRadiusOf,
} from '../../../src/components/molecules/CharacterAvatar/avatar-metrics'
import type { CharacterAvatarProps } from '../../../src/components/molecules/CharacterAvatar/CharacterAvatar'
import type { UnknownCharacterFaceProps } from '../../../src/components/molecules/CharacterAvatar/UnknownCharacterFace'
import { View, joinClass } from '../../native'
import { DiskCachedImage } from '../atoms/DiskCachedImage'
import { AlertTriangleIcon } from '../atoms/Icon'

/**
 * 잘라 낸 전신 그림. 크롭 상자를 자리에 세우고 그림은 그 상자를 채운다. 리셋이 그림의 폭을 부모 폭으로 막아서, 원보다 큰 그림을 그림 자신에
 * 크기로 주면 줄어든다
 */
function FaceImage(props: { avatar: CharacterAvatarProps; imageUrl: string; crop: ReturnType<typeof faceCropStyle> }): React.JSX.Element {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', ...props.crop }}>
      <DiskCachedImage
        testID={props.avatar.imageTestID}
        accessibilityLabel={props.avatar.name}
        uri={props.imageUrl}
        blurRadius={props.avatar.unavailable === true ? blurRadiusOf(props.avatar.size) : undefined}
        style={{ width: '100%', height: '100%' }}
      />
    </View>
  )
}

/** 오버 프레임의 마스크. 원 위의 네모와 원을 합친 모양만 남긴다 */
function overFrameMaskStyle(size: number): CSSProperties {
  const frame = overFrameMask(size)
  const image = `linear-gradient(#000, #000), radial-gradient(circle closest-side, #000 calc(100% - 0.5px), transparent 100%)`
  const position = `0 0, ${frame.circle.left}px ${frame.circle.top}px`
  const maskSize = `${frame.upper.width}px ${frame.upper.height}px, ${frame.circle.size}px ${frame.circle.size}px`
  return {
    position: 'absolute',
    left: frame.left,
    top: frame.top,
    width: frame.width,
    height: frame.height,
    maskImage: image,
    maskPosition: position,
    maskSize,
    maskRepeat: 'no-repeat',
    WebkitMaskImage: image,
    WebkitMaskPosition: position,
    WebkitMaskSize: maskSize,
    WebkitMaskRepeat: 'no-repeat',
  }
}

function OverFrameAvatar(props: CharacterAvatarProps): React.JSX.Element {
  return (
    <View testID={props.testID} pointerEvents="none" style={{ width: props.size, height: props.size, zIndex: 1 }} className={joinClass('rounded-full', props.className)}>
      {props.imageUrl !== null && (
        <div style={overFrameMaskStyle(props.size)}>
          <FaceImage avatar={props} imageUrl={props.imageUrl} crop={overFrameCropStyle(props.size, props.faceZoom, props.mirrored)} />
        </div>
      )}
      {(props.imageUrl === null || props.unavailable === true) && (
        <View className="absolute inset-0 overflow-hidden rounded-full">
          {props.imageUrl === null && props.fallback}
          {props.unavailable === true && <UnavailableFaceMark size={props.size} />}
        </View>
      )}
    </View>
  )
}

export function CharacterAvatar(props: CharacterAvatarProps): React.JSX.Element {
  const overFrameEnabled = useOverFrameStore((state) => state.enabled)
  if (props.overFrame === true && overFrameEnabled) return <OverFrameAvatar {...props} />

  return (
    <View testID={props.testID} style={{ width: props.size, height: props.size }} className={joinClass('overflow-hidden rounded-full', props.className)}>
      {props.imageUrl !== null && (
        <FaceImage avatar={props} imageUrl={props.imageUrl} crop={faceCropStyle(props.size, props.faceZoom, props.mirrored)} />
      )}
      {props.imageUrl === null && props.fallback}
      {props.unavailable === true && <UnavailableFaceMark size={props.size} />}
    </View>
  )
}

/** 조회할 수 없는 캐릭터의 얼굴 원을 덮는 덮개와 경고 아이콘 */
export function UnavailableFaceMark(props: { size: number }): React.JSX.Element {
  const iconSize = props.size * ICON_RATIO
  return (
    <View testID="portrait-unavailable" pointerEvents="none" role="img" aria-label="조회 불가" className="absolute inset-0 items-center justify-center">
      <View className="absolute inset-0 bg-error-tint opacity-70" />
      <AlertTriangleIcon style={{ width: iconSize, height: iconSize }} className="text-error-ink" strokeWidth={2.25} aria-hidden />
    </View>
  )
}

/** 그림을 모르는 캐릭터의 얼굴. 테마와 관계없는 남색 그라디언트 원에 흰 실루엣이다 */
export function UnknownCharacterFace(props: UnknownCharacterFaceProps): React.JSX.Element {
  const scale = props.size / SILHOUETTE_CROP.size
  const centerX = props.mirrored === true ? SILHOUETTE_SIZE - SILHOUETTE_CROP.centerX : SILHOUETTE_CROP.centerX
  const silhouette = unknownCharacterAsset()
  return (
    <View testID={props.testID} className="h-full w-full" style={{ backgroundImage: `linear-gradient(to bottom right, ${BACKDROP_GRADIENT.join(', ')})` }}>
      {silhouette !== null && (
        <img
          src={typeof silhouette === 'object' ? silhouette.uri : String(silhouette)}
          alt=""
          style={{
            position: 'absolute',
            width: SILHOUETTE_SIZE * scale,
            height: SILHOUETTE_SIZE * scale,
            maxWidth: 'none',
            left: props.size / 2 - centerX * scale,
            top: props.size / 2 - SILHOUETTE_CROP.centerY * scale,
            transform: props.mirrored === true ? 'scaleX(-1)' : undefined,
          }}
        />
      )}
    </View>
  )
}
