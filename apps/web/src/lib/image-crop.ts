import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { CSSProperties } from 'react'

/**
 * 크롭을 CSS 배경으로. 크롭 표의 숫자가 CSS `background-size` 의 폭과 `background-position` 의 두 퍼센트라 그대로 옮긴다.
 * 덮는 크롭(`cover`)은 상자를 덮고 크롭의 두 퍼센트 자리에 놓는다. 서버가 잘라 둔 그림과 크롭 표에 없는 그림이 그렇다.
 *
 * @example <span style={{ backgroundImage: `url(${src})`, ...cropBackground(crop) }} />
 */
export function cropBackground(crop: ImageCrop): Pick<CSSProperties, 'backgroundSize' | 'backgroundPosition' | 'backgroundRepeat'> {
  return {
    backgroundSize: crop.kind === 'cover' ? 'cover' : `${crop.widthPercent}% auto`,
    backgroundPosition: `${crop.positionXPercent}% ${crop.positionYPercent}%`,
    backgroundRepeat: 'no-repeat',
  }
}
