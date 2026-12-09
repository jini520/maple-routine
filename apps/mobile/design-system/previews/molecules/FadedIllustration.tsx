import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import type { Cards } from '../../card'
import { View } from '../../native'
import { FadedIllustration, IllustratedCard } from '../../parts/molecules/FadedIllustration'

/** 웹 디자인 시스템의 보스 카드와 같은 보스 */
const BOSS_KEY = 'bardrix'

const VARIANTS = ['card', 'hero'] as const

export const cards: Cards = {
  FadedIllustration: {
    height: 170,
    width: 700,
    render: () => {
      const art = bossPortraitArt(bossPortraitAssetIdOf(BOSS_KEY))
      return (
        <View className="flex-row gap-6">
          {VARIANTS.map((variant) => (
            <IllustratedCard key={variant} className="relative h-[120px] w-80 overflow-hidden">
              <FadedIllustration source={art.image} crop={art.crop} variant={variant} />
            </IllustratedCard>
          ))}
        </View>
      )
    },
  },
}
