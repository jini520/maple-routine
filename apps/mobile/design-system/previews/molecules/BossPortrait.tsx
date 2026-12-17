import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import type { Cards } from '../../card'
import { View } from '../../native'
import { BossPortrait } from '../../parts/molecules/BossPortrait'

/** 웹 디자인 시스템의 보스 카드와 같은 보스 */
const BOSS_KEY = 'bardrix'

export const cards: Cards = {
  BossPortrait: {
    height: 110,
    render: () => {
      const portraitAssetId = bossPortraitAssetIdOf(BOSS_KEY)
      const label = bossNameOf(BOSS_KEY, BOSS_KEY)
      return (
        <View className="flex-row items-center gap-4">
          <BossPortrait portraitAssetId={portraitAssetId} label={label} />
          <BossPortrait portraitAssetId={null} label={label} />
          <BossPortrait portraitAssetId={portraitAssetId} label={label} shape="square" />
          <BossPortrait portraitAssetId={null} label={label} shape="square" />
        </View>
      )
    },
  },
}
