import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import { BossRing, BossRingPortrait } from '../../../src/components/molecules/BossRingPortrait'
import type { Cards } from '../../card'

const BOSS_KEY = 'bardrix'

export const cards = {
  BossRing: {
    height: 100,
    render: () => (
      <div className="flex items-start gap-4">
        <BossRing difficulty="extreme" portraitSize={48} />
        <BossRing difficulty="hard" portraitSize={32} />
      </div>
    ),
  },
  BossRingPortrait: {
    height: 100,
    render: () => {
      const portraitAssetId = bossPortraitAssetIdOf(BOSS_KEY)
      const label = bossNameOf(BOSS_KEY, BOSS_KEY)
      return (
        <div className="flex items-start gap-4">
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty="extreme" />
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty="hard" />
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty="extreme" portraitSize={32} />
          <BossRingPortrait portraitAssetId={portraitAssetId} label={label} difficulty={null} />
        </div>
      )
    },
  },
} satisfies Cards
