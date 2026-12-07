import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { THEME_BACKGROUND_ASSETS } from '../../assets/generated/themes'

/**
 * 테마 배경 그림. 앱 번들에 든 그림이라 서버 그림 표를 찾는 core 의 `lib/assets/asset-lookup.ts` 와 따로 있다.
 * 파일이 없으면 배경만 사라지고 테마는 산다.
 *
 * @param slug 테마 정의의 `background.image`
 */
export function getThemeBackgroundUrl(slug: string): ImageAssetRef | null {
  return THEME_BACKGROUND_ASSETS[slug.normalize('NFC')] ?? null
}
