import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import { RowArt } from '../../../src/components/atoms/RowArt'
import type { Cards } from '../../card'

export const cards = {
  RowArt: {
    height: 160,
    render: () => {
      const art = bossPortraitArt(bossPortraitAssetIdOf('bardrix'))
      return (
        <div className="flex w-[330px] flex-col gap-2">
          <div className="relative h-14 overflow-hidden rounded-xl bg-media-surface">
            <RowArt {...art} />
          </div>
          <div className="relative h-14 overflow-hidden rounded-xl bg-media-surface">
            <RowArt {...art} dim />
          </div>
        </div>
      )
    },
  },
} satisfies Cards
