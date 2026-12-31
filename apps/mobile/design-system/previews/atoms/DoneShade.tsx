import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import type { Cards } from '../../card'
import { View } from '../../native'
import { DoneShade } from '../../parts/atoms/DoneShade'
import { BossPortrait } from '../../parts/molecules/BossPortrait'

const BOSS_KEY = 'bardrix'

/** 보스 고르기의 고른 타일(48) · today 의 끝낸 보스(38). 둥근 그림은 부모가 모서리를 자른다 */
const SIZES = [
  { size: 48, check: 'h-[22px] w-[22px]' },
  { size: 38, check: 'h-[17px] w-[17px]' },
] as const

export const cards: Cards = {
  DoneShade: {
    height: 100,
    render: () => (
      <View className="flex-row items-center gap-4">
        {SIZES.map(({ size, check }) => (
          <View key={size} className="overflow-hidden rounded-full" style={{ width: size, height: size }}>
            <BossPortrait portraitAssetId={bossPortraitAssetIdOf(BOSS_KEY)} label={bossNameOf(BOSS_KEY, BOSS_KEY)} size={size} />
            <DoneShade checkClassName={check} />
          </View>
        ))}
      </View>
    ),
  },
}
