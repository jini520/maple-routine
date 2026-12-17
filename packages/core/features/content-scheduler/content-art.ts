/**
 * 컨텐츠 카드에 까는 그림과 컨텐츠 줄 앞의 작은 그림. 앱과 웹의 스케줄러 카드 · 컨텐츠 관리 줄 · today 위젯이 같은 그림을 쓴다.
 */
import type { ImageAssetRef } from '../../types/image-asset'
import {
  bossPortraitArt,
  bossPortraitIconArt,
  bossPortraitTileArt,
  dailyQuestRegionArt,
  dailyQuestRegionTileArt,
  getDailyQuestRegionIconUrl,
} from '../../lib/assets/asset-lookup'
import { COVER_CROP, type CroppedArt, type ImageCrop } from '../../lib/image-crop'
import { findContent } from '../../lib/scheduler/contents'

export interface ContentArt {
  /** 배경 그림. 표에 없거나 그림을 못 찾으면 `null` 이다. */
  source: ImageAssetRef | null
  crop: ImageCrop
  /** 이름 앞 지역 아이콘. */
  iconUrl: ImageAssetRef | null
}

/**
 * 컨텐츠 표 줄의 그림. 보스 초상과 지도는 크롭 종류가 달라 그림 종류마다 따로 찾는다.
 *
 * @param contentKey 컨텐츠 key. 표에 없는 컨텐츠는 `null` 이다
 */
export function contentArtOf(contentKey: string | null): ContentArt {
  const background = findContent(contentKey)?.background
  const iconUrl = getDailyQuestRegionIconUrl(background?.regionIcon ?? null)
  const art = background?.portrait !== undefined ? bossPortraitArt(background.portrait) : dailyQuestRegionArt(background?.map)
  return { source: art.image, crop: art.crop, iconUrl }
}

/**
 * 웹 스케줄러 컨텐츠 타일의 그림. 카드 줄과 모양이 달라 서버가 타일 모양으로 자른 그림을 쓰고, 없으면 카드 그림이다. 이름 앞 지역 아이콘은
 * 카드와 같다.
 *
 * @param contentKey 컨텐츠 key. 표에 없는 컨텐츠는 `null` 이다
 */
export function contentTileArtOf(contentKey: string | null): ContentArt {
  const background = findContent(contentKey)?.background
  const iconUrl = getDailyQuestRegionIconUrl(background?.regionIcon ?? null)
  const art = background?.portrait !== undefined ? bossPortraitTileArt(background.portrait) : dailyQuestRegionTileArt(background?.map)
  return { source: art.image, crop: art.crop, iconUrl }
}

/**
 * 컨텐츠 줄 앞의 작은 그림. 컨텐츠 표의 지역 아이콘이 있으면 그것을 상자에 덮고, 없으면 배경 보스 초상의 원형 아이콘이다.
 * 배경이 초상인 줄도 지역 아이콘이 있으면 지역 아이콘이다(에픽 던전).
 * 둘 다 없으면 `image` 가 `null` 이다. 남은 스케줄은 그때 이름 글자로 그리고(`questMarkOf`), 웹 공유 컨텐츠는 빈 상자로 둔다.
 *
 * @param contentKey 컨텐츠 key. 표에 없는 컨텐츠는 `null` 이다
 * @example const icon = contentIconOf(item.contentKey) // <CropImage image={icon.image} crop={icon.crop} size={20} />
 */
export function contentIconOf(contentKey: string | null): CroppedArt {
  const background = findContent(contentKey)?.background
  if (background?.regionIcon !== undefined) return { image: getDailyQuestRegionIconUrl(background.regionIcon), crop: COVER_CROP }
  if (background?.portrait !== undefined) return bossPortraitIconArt(background.portrait)
  return { image: null, crop: COVER_CROP }
}
