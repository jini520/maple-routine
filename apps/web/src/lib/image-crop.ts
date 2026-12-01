import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { CSSProperties } from 'react'

/**
 * 크롭 표 한 줄을 CSS 배경으로. 크롭 표의 숫자가 CSS `background-size` 의 폭과 `background-position` 의 두 퍼센트라 그대로 옮긴다.
 * 표에 없는 그림(`cover`)은 상자를 덮고 가운데에 둔다.
 *
 * @example <span style={{ backgroundImage: `url(${src})`, ...cropBackground(crop) }} />
 */
export function cropBackground(crop: ImageCrop): Pick<CSSProperties, 'backgroundSize' | 'backgroundPosition' | 'backgroundRepeat'> {
  if (crop.kind === 'cover') return { backgroundSize: 'cover', backgroundPosition: '50% 50%', backgroundRepeat: 'no-repeat' }
  return {
    backgroundSize: `${crop.widthPercent}% auto`,
    backgroundPosition: `${crop.positionXPercent}% ${crop.positionYPercent}%`,
    backgroundRepeat: 'no-repeat',
  }
}
