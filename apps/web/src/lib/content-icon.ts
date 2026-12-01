import { getBossPortraitIconCrop, getBossPortraitUrl, getDailyQuestRegionIconUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { COVER_CROP, type ImageCrop } from '@maple-routine/core/lib/image-crop'
import { findContent } from '@maple-routine/core/lib/scheduler/contents'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

/**
 * 컨텐츠 줄 앞의 작은 그림. 컨텐츠 표의 지역 아이콘이 있으면 그것을 상자에 덮고, 없으면 보스 초상(에픽 던전)을 원형 아이콘 크롭 표대로
 * 자른다. 둘 다 없으면 그림 없이 상자만 남는다.
 *
 * @example const icon = contentIconOf(quest.contentKey) // <CropImage image={icon.image} crop={icon.crop} size={20} />
 */
export function contentIconOf(contentKey: string | null): { readonly image: ImageAssetRef | null; readonly crop: ImageCrop } {
  const background = findContent(contentKey)?.background
  if (background?.regionIcon !== undefined) return { image: getDailyQuestRegionIconUrl(background.regionIcon), crop: COVER_CROP }
  if (background?.portrait !== undefined) {
    return { image: getBossPortraitUrl(background.portrait), crop: getBossPortraitIconCrop(background.portrait) }
  }
  return { image: null, crop: COVER_CROP }
}
