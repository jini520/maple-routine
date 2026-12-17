import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import { BossRingPortrait } from '../../../src/components/molecules/BossRingPortrait'
import type { Cards } from '../../card'

const BOSS_KEY = 'bardrix'

export const cards = {
  BossRingPortrait: {
    height: 100,
    render: () => {
      const portraitAssetId = bossPortraitAssetIdOf(BOSS_KEY)
      const label = bossNameOf(BOSS_KEY, BOSS_KEY)
      return (
        <div className="flex items-start gap-4">
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty="extreme" />
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty="hard" />
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty="extreme" portraitSize={42} badge={false} />
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty={null} />
        </div>
      )
    },
  },
} satisfies Cards
