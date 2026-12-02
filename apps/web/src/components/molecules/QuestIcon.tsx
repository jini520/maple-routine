import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { CropImage } from '../atoms/CropImage'

/**
 * 퀘스트 줄 앞의 지역 아이콘. 모서리 4 이고 끝낸 퀘스트는 흐리게 둔다. 그림이 없는 퀘스트는 아이콘 대신 글자라 그림을 꼭 받는다.
 *
 * @example mark.kind === 'icon' && <QuestIcon image={mark.image} crop={mark.crop} size={20} faded={quest.done} />
 */
export function QuestIcon({
  image,
  crop,
  size,
  label,
  faded = false,
}: {
  readonly image: ImageAssetRef
  readonly crop: ImageCrop
  readonly size: number
  /** 읽어 줄 이름. 옆에 이름 글자가 있으면 주지 않는다 */
  readonly label?: string
  readonly faded?: boolean
}) {
  return <CropImage image={image} crop={crop} size={size} label={label} className={`rounded-[4px] bg-panel ${faded ? 'opacity-45' : ''}`} />
}
