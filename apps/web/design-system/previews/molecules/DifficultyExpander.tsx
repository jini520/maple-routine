import { activeDifficultiesNow, bossNameOf } from '@maple-routine/core/lib/boss/bosses'

import { DifficultyExpander } from '../../../src/components/molecules/DifficultyExpander'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  DifficultyExpander: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-4">
        <DifficultyExpander label={bossNameOf('bardrix', 'bardrix')} difficulties={activeDifficultiesNow('bardrix')} value="extreme" onChange={noop} />
        <DifficultyExpander label={bossNameOf('bardrix', 'bardrix')} difficulties={activeDifficultiesNow('bardrix')} value="hard" onChange={noop} />
        <DifficultyExpander label={bossNameOf('papulatus', 'papulatus')} difficulties={activeDifficultiesNow('papulatus')} value="chaos" onChange={noop} />
      </div>
    ),
  },
} satisfies Cards
