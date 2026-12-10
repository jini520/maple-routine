/**
 * RN 의 `Image` 자리에 쓰는 `<img>` 도움. 앱의 그림 값(`ImageAssetRef`)은 게임 그림이면 주소와 크기를 든 객체이고, 앱에 든 그림이면 묶을 때
 * data URI 글자가 된다. 묶음에 넣으면 캔버스 한도를 넘는 앱 그림은 `appImageUri` 로 캔버스에 함께 올린 파일을 가리킨다. 리셋이 그림의 폭을
 * 부모 폭으로 막아서, 부모보다 크게 그리는 그림은 `maxWidth: 'none'` 을 준다
 */
import type { CSSProperties } from 'react'

import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { imageCropStyle, resolveImageCropLayout } from '../src/lib/image-crop-layout'
import { DESIGN_BASE } from './demo'
import { cssOf } from './native'

/**
 * 그림 값의 주소
 * @example <img src={imageUri(source)} alt="" />
 */
export function imageUri(source: ImageAssetRef): string {
  return typeof source === 'object' ? source.uri : String(source)
}

/**
 * 캔버스에 파일로 함께 올린 앱 그림(`apps/mobile/assets/` 아래)의 주소. 캔버스 빌드가 칸이 그리는 이 주소를 모아 그 파일을 올린다
 * @param path `assets/` 아래 경로
 * @example <img src={appImageUri('splash/body-wide.png')} alt="" />
 */
export function appImageUri(path: string): string {
  return `${DESIGN_BASE}app-images/${path}`
}

/**
 * 크롭 표대로 자른 그림. 자르는 계산은 앱의 `lib/image-crop-layout` 이고, 덮는 배치는 앱의 `expo-image` 대신 `object-fit` ·
 * `object-position` 으로 그린다. 부모는 `overflow-hidden` 상자다
 * @example <CroppedImage source={image} crop={crop} testID="boss-portrait-image" />
 */
export function CroppedImage(props: { source: ImageAssetRef; crop: ImageCrop; testID: string }): React.JSX.Element {
  const { source } = props
  const layout = resolveImageCropLayout(props.crop, typeof source === 'object' ? { width: source.width, height: source.height } : null)
  const style: CSSProperties =
    layout.kind === 'cover'
      ? { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${layout.position.left} ${layout.position.top}` }
      : cssOf(imageCropStyle(layout))
  return <img data-testid={props.testID} src={imageUri(source)} alt="" style={{ ...style, maxWidth: 'none' }} />
}
