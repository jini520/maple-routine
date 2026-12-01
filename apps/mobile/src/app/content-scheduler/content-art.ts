/**
 * 컨텐츠 카드에 까는 그림. 스케줄러 카드와 컨텐츠 관리 줄이 같은 그림을 쓴다.
 */
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import {
  getBossPortraitCrop,
  getBossPortraitUrl,
  getDailyQuestBackgroundUrl,
  getDailyQuestRegionCrop,
  getDailyQuestRegionIconUrl,
} from '@maple-routine/core/lib/assets/asset-lookup'
import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import { findContent } from '@maple-routine/core/lib/scheduler/contents'

export interface ContentArt {
  /** 배경 그림. 표에 없거나 그림을 못 찾으면 `null` 이다. */
  source: ImageAssetRef | null
  crop: ImageCrop
  /** 이름 앞 지역 아이콘. */
  iconUrl: ImageAssetRef | null
}

/**
 * 컨텐츠 표 줄의 그림. 보스 초상과 지도는 자르는 표가 달라 그림 종류마다 크롭을 따로 찾는다.
 *
 * @param contentKey 컨텐츠 key. 표에 없는 컨텐츠는 `null` 이다
 */
export function contentArtOf(contentKey: string | null): ContentArt {
  const background = findContent(contentKey)?.background
  const iconUrl = getDailyQuestRegionIconUrl(background?.regionIcon ?? null)
  if (background?.portrait !== undefined) {
    return { source: getBossPortraitUrl(background.portrait), crop: getBossPortraitCrop(background.portrait), iconUrl }
  }
  const map = background?.map ?? null
  return { source: getDailyQuestBackgroundUrl(map), crop: getDailyQuestRegionCrop(map), iconUrl }
}
