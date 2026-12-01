/**
 * 크롭 표 한 줄의 값. 크롭 표(`imageCrops` 칸)의 숫자는 CSS `background-size` 의 폭과 `background-position` 의 두
 * 퍼센트다.
 *
 * 조회(`boss-icons` · `daily-quest-backgrounds`)가 이 값을 돌려주고, 앱의 `lib/image-crop-layout.ts` 가 그것을
 * RN 의 `<Image>` 배치로 푼다.
 */

/** 크롭 표의 한 줄. 조회 함수 셋이 이 모양을 돌려준다. 표에 없는 그림은 상자를 덮는다(`cover`). */
export type ImageCrop =
  | { readonly kind: 'cover' }
  | {
      readonly kind: 'sized'
      /** 그림 폭. 상자 폭에 대한 % */
      readonly widthPercent: number
      readonly positionXPercent: number
      readonly positionYPercent: number
    }

/** 크롭 표에 없는 그림의 크롭. */
export const COVER_CROP: ImageCrop = { kind: 'cover' }
