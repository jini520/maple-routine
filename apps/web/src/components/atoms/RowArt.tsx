import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { cropBackground } from '../../lib/image-crop'
import { imageSrc } from '../../lib/image-ref'

/** 그림은 왼쪽에서 보이고 이름 뒤에서 흐려져 배지 자리에서 사라진다. 앱 카드의 덧칠 끝점과 같다 */
const ART_FADE = 'linear-gradient(to right, #000 0%, #000 38%, transparent 76%, transparent 100%)'

/**
 * 56 높이 그림 카드(컨텐츠 · 보스 줄)의 바탕 그림. 반투명(50%)으로 깔고 오른쪽으로 흐려진다. 흐린 줄(`dim`)은 더 옅게(20%) 둔다.
 * 그림이 없으면 아무것도 그리지 않는다. 그림을 모를 때 비슷한 그림을 붙이면 틀린 것을 그리는 셈이다.
 *
 * @example <RowArt image={getBossPortraitUrl(id)} crop={getBossPortraitCrop(id)} />
 */
export function RowArt({ image, crop, dim = false }: { readonly image: ImageAssetRef | null; readonly crop: ImageCrop; readonly dim?: boolean }) {
  if (image === null) return null
  return (
    <span
      aria-hidden="true"
      className={`absolute inset-0 ${dim ? 'opacity-20' : 'opacity-50'}`}
      style={{ backgroundImage: `url("${imageSrc(image)}")`, ...cropBackground(crop), maskImage: ART_FADE, WebkitMaskImage: ART_FADE }}
    />
  )
}
