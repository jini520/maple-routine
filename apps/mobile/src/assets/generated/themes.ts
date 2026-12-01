/**
 * ⚠️ 이 파일은 생성물이다. **손으로 고치지 마라.** 고쳐도 다음 생성에서 사라진다.
 *
 * 만드는 법: 저장소 루트에서 `pnpm assets:gen` (scripts/generate-asset-manifest.mjs)
 * 무엇: 테마 배경 이미지. `lib/assets/theme-backgrounds.ts`
 * 원본: src/assets/themes/*.{webp,jpg,png}
 *
 * 값의 타입은 번들러가 정한다. Metro 는 에셋 id(숫자)를 준다. 그것을
 * 한 줄로 적어 둔 것이 `ImageAssetRef` 다.
 */

import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import a0 from '../themes/blackmage-background.webp'
import a1 from '../themes/hontail-background.webp'

export const THEME_BACKGROUND_ASSETS: Record<string, ImageAssetRef> = {
  "blackmage-background": a0,
  "hontail-background": a1,
}
