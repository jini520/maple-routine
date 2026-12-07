import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { cropBackground } from '../../lib/image-crop'
import { imageSrc } from '../../lib/image-ref'

/**
 * 크롭 표대로 자른 그림 상자. 보스 초상 · 지역 아이콘처럼 상자보다 큰 그림에서 한 곳을 보인다. 그림이 없으면 같은 크기의 빈 상자다.
 * 그림을 모를 때 비슷한 그림을 붙이면 틀린 것을 그리는 셈이라 비운다.
 *
 * @example <CropImage image={getBossPortraitUrl(id)} crop={getBossPortraitIconCrop(id)} size={30} label="스우" className="rounded-[8.4px] bg-panel" />
 */
export function CropImage({
  image,
  crop,
  size,
  label,
  className = '',
}: {
  readonly image: ImageAssetRef | null
  readonly crop: ImageCrop
  readonly size: number
  /** 읽어 줄 이름. 옆에 같은 이름의 글자가 있으면 주지 않는다 */
  readonly label?: string
  readonly className?: string
}) {
  return (
    <span
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className={`block shrink-0 overflow-hidden ${className}`}
      style={{
        width: size,
        height: size,
        ...(image === null ? {} : { backgroundImage: `url("${imageSrc(image)}")`, ...cropBackground(crop) }),
      }}
    />
  )
}
