import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'

import { BossIcon } from '../../../src/components/molecules/BossIcon'
import type { Cards } from '../../card'

const BOSS_KEY = 'bardrix'

export const cards = {
  BossIcon: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-3">
        <BossIcon bossKey={BOSS_KEY} size={30} />
        <BossIcon bossKey={BOSS_KEY} size={36} shape="circle" />
        <BossIcon bossKey={BOSS_KEY} size={34} label={bossNameOf(BOSS_KEY, BOSS_KEY)} faded />
        <BossIcon bossKey={null} size={30} />
      </div>
    ),
  },
} satisfies Cards
