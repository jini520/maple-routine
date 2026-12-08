import { bossShortNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { MAX_PARTY_SIZE } from '@maple-routine/core/lib/cashbook/item-split'

import { NumberStepper } from '../../../src/components/molecules/NumberStepper'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  NumberStepper: {
    height: 80,
    render: () => {
      const name = bossShortNameOf('bardrix', 'bardrix')
      const max = getMaxPartySize('bardrix', 'extreme')
      return (
        <div className="flex items-center gap-6">
          <NumberStepper label={`${name} 파티원 수`} value={1} max={max} onChange={noop} />
          <NumberStepper size="md" label="분배 파티원 수" value={MAX_PARTY_SIZE} max={MAX_PARTY_SIZE} onChange={noop} />
          <NumberStepper size="sm" label={`${name} 파티 인원`} value={2} max={max} onChange={noop} />
        </div>
      )
    },
  },
} satisfies Cards
