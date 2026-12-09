import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'

import type { Cards } from '../../card'
import { View } from '../../native'
import { BossRingPortrait } from '../../parts/organisms/BossRingPortrait'

/** 보스 초상 카드와 같은 보스 */
const BOSS_KEY = 'bardrix'
/** Figma 의 초상 크기 셋 */
const SIZES = [48, 40, 32] as const
/** 고리 색 다섯과 난이도를 합친 보스 */
const DIFFICULTIES: readonly (BossDifficulty | null)[] = ['easy', 'normal', 'hard', 'chaos', 'extreme', null]

export const cards: Cards = {
  BossRingPortrait: {
    height: 260,
    width: 480,
    render: () => (
      <View className="gap-4">
        {SIZES.map((size) => (
          <View key={size} className="flex-row items-start gap-4">
            {DIFFICULTIES.map((difficulty) => (
              <BossRingPortrait
                key={difficulty ?? 'none'}
                portraitAssetId={bossPortraitAssetIdOf(BOSS_KEY)}
                label={bossNameOf(BOSS_KEY, BOSS_KEY)}
                difficulty={difficulty}
                portraitSize={size}
              />
            ))}
          </View>
        ))}
      </View>
    ),
  },
}
