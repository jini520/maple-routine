/**
 * 크롭 표 한 줄의 값. 크롭 표(`imageCrops` 칸)의 숫자는 CSS `background-size` 의 폭과 `background-position` 의 두
 * 퍼센트다.
 *
 * 조회(`lib/assets/asset-lookup.ts`)가 그림과 함께 이 값을 돌려주고, 앱의 `lib/image-crop-layout.ts` 가 그것을 RN 의
 * 그림 배치로, 웹의 `lib/image-crop.ts` 가 CSS 배경으로 푼다.
 */
import type { ImageAssetRef } from '../types/image-asset'

/**
 * 그림을 상자에 놓는 법. `cover` 는 상자를 덮고 두 퍼센트 자리에 놓는다(CSS `background-size: cover`). 서버가 잘라 둔
 * 그림과 크롭 표에 없는 그림이 이것이다. `sized` 는 크롭 표의 한 줄 그대로다.
 */
export type ImageCrop =
  | {
      readonly kind: 'cover'
      readonly positionXPercent: number
      readonly positionYPercent: number
    }
  | {
      readonly kind: 'sized'
      /** 그림 폭. 상자 폭에 대한 % */
      readonly widthPercent: number
      readonly positionXPercent: number
      readonly positionYPercent: number
    }

/** 크롭 표에 없는 그림의 크롭. 상자를 덮고 가운데를 보인다. */
export const COVER_CROP: ImageCrop = { kind: 'cover', positionXPercent: 50, positionYPercent: 50 }

/** 상자에 놓을 그림과 놓는 법. 그림을 못 찾으면 `image` 가 `null` 이고 화면이 비운다. */
export interface CroppedArt {
  readonly image: ImageAssetRef | null
  readonly crop: ImageCrop
}
