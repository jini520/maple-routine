import { activeDifficultiesNow, bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import { BossManageRow } from '../../../src/components/molecules/BossManageRow'
import type { Cards } from '../../card'

const noop = () => undefined
const SOLO = { partySize: 1, crystal: { myShare: null, sharesTotal: null, splitFeePercent: null } }

function rowOf(key: string) {
  return {
    name: bossNameOf(key, key),
    portraitAssetId: bossPortraitAssetIdOf(key),
    difficulties: activeDifficultiesNow(key),
    party: SOLO,
    onSelectDifficulty: noop,
    onEditParty: noop,
  }
}

export const cards = {
  BossManageRow: {
    height: 160,
    render: () => (
      <div className="grid w-[640px] grid-cols-2 gap-x-4 gap-y-2">
        <BossManageRow {...rowOf('bardrix')} tracked difficulty="extreme" onToggle={noop} />
        <BossManageRow {...rowOf('limbo')} tracked={false} difficulty={null} onToggle={noop} />
        <BossManageRow {...rowOf('bardrix')} difficulty="extreme" />
        <BossManageRow {...rowOf('limbo')} tracked={false} dimmed difficulty={null} onToggle={noop} />
      </div>
    ),
  },
} satisfies Cards
