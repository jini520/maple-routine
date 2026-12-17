/**
 * 크롭 한 줄을 RN 의 그림 배치로 푸는 계산.
 *
 * 크롭 값(core 의 `lib/image-crop.ts`)은 CSS `background-size` 의 폭과 `background-position` 의 두 퍼센트인데, RN 에는
 * 배경 이미지가 없어 그림을 손으로 앉혀야 한다. 그 변환이 여기 있다. 그리는 부품(`FadedIllustration` · `BossPortrait`)이 쓴다.
 *
 * 덮는 배치(`cover`)는 `expo-image` 가 `contentFit="cover"` 와 `contentPosition` 으로 그린다. RN `<Image>` 의 `cover` 는 늘
 * 가운데에 놓아, 서버가 잘라 둔 그림을 크롭 줄의 세로 자리에 놓을 수 없다. 크롭 줄대로 놓는 배치(`sized`)는 RN `<Image>` 다.
 */
import type { ImageStyle } from 'react-native'

import type { ImageCrop } from '@maple-routine/core/lib/image-crop'

import type { ImageNaturalSize } from './image-aspect'

export type ImageCropLayout =
  | {
      kind: 'cover'
      /** `expo-image` 의 `contentPosition`. CSS `object-position` 과 같은 퍼센트다. */
      position: { left: `${number}%`; top: `${number}%` }
    }
  | {
      kind: 'sized'
      /** 부모 폭 기준. */
      width: `${number}%`
      aspectRatio: number
      left: `${number}%`
      top: `${number}%`
      /** 자기 크기 기준. `left` 와 짝을 이뤄 `background-position` 퍼센트가 된다. */
      translateX: `${number}%`
      translateY: `${number}%`
    }

const CENTER: ImageCropLayout = { kind: 'cover', position: { left: '50%', top: '50%' } }

/**
 * 크롭 한 줄 + 고유 크기 → RN 배치.
 *
 * CSS `background-position: X% Y%` 는 `left = (부모폭 − 그림폭) × X%` 인데, 그것이
 * `left: X%`(부모 기준) + `translateX: -X%`(자기 기준)와 **같은 값**이다. RN 도 두 퍼센트의 기준이
 * CSS 와 같아서 **부모를 안 재도 된다**(`onLayout` 을 쓰면 첫 프레임에 그림이 없다).
 *
 * 크롭 줄인데 고유 크기를 모르면 상자를 덮고 가운데에 놓는다. 크롭은 어디를 보여줄지의 조정값이지 그림의 존재 조건이 아니다.
 *
 * 크기 검사가 `<= 0` 이 아니라 `Number.isFinite` 인 것은 `undefined <= 0` 이 **false** 라 가드를
 * 통과해 `aspectRatio: NaN` 이 나가던 것을 고친 자리다. NaN 은 에러가 아니라 레이아웃만 무너뜨린다.
 */
export function resolveImageCropLayout(
  crop: ImageCrop,
  natural: ImageNaturalSize | null,
): ImageCropLayout {
  if (crop.kind === 'cover') {
    return { kind: 'cover', position: { left: `${crop.positionXPercent}%`, top: `${crop.positionYPercent}%` } }
  }
  if (natural === null) return CENTER
  if (!Number.isFinite(natural.width) || natural.width <= 0) return CENTER
  if (!Number.isFinite(natural.height) || natural.height <= 0) return CENTER

  const { widthPercent, positionXPercent: x, positionYPercent: y } = crop

  return {
    kind: 'sized',
    width: `${widthPercent}%`,
    aspectRatio: natural.width / natural.height,
    left: `${x}%`,
    top: `${y}%`,
    translateX: `${-x}%`,
    translateY: `${-y}%`,
  }
}

/**
 * 배치를 그림의 스타일로. 위 함수를 순수하게 남겨 단위 테스트가 되도록 갈랐다.
 *
 * **두 경우 다 두 축의 이름을 부른다.** 안 적은 축에는 그림의 고유 크기가 남아, `sized` 는 종횡비를
 * 잃고 `cover` 는 상자를 안 채운다. 둘 다 에러가 안 난다.
 */
export function imageCropStyle(layout: ImageCropLayout): ImageStyle {
  if (layout.kind === 'cover') {
    return {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      width: undefined,
      height: undefined,
    }
  }

  return {
    position: 'absolute',
    width: layout.width,
    height: undefined,
    aspectRatio: layout.aspectRatio,
    left: layout.left,
    top: layout.top,
    transform: [{ translateX: layout.translateX }, { translateY: layout.translateY }],
  }
}
