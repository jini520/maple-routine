import { bossPortraitIconArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { COVER_CROP } from '@maple-routine/core/lib/image-crop'

import { CropImage } from '../../../src/components/atoms/CropImage'
import type { Cards } from '../../card'

const BOSS_KEY = 'bardrix'

export const cards = {
  CropImage: {
    height: 80,
    render: () => {
      const art = bossPortraitIconArt(bossPortraitAssetIdOf(BOSS_KEY))
      return (
        <div className="flex items-center gap-3">
          <CropImage {...art} size={30} label={bossNameOf(BOSS_KEY, BOSS_KEY)} className="rounded-[8.4px] bg-panel" />
          <CropImage {...art} size={40} className="rounded-full bg-hover" />
          <CropImage image={null} crop={COVER_CROP} size={30} className="rounded-[8.4px] bg-panel" />
        </div>
      )
    },
  },
} satisfies Cards
