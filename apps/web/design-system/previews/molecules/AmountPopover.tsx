import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

import { AmountPopover } from '../../../src/components/molecules/AmountPopover'
import type { Cards } from '../../card'
import { DEMO_DROP_PRICES } from '../../demo'

const noop = () => undefined

export const cards = {
  AmountPopover: {
    height: 280,
    render: () => (
      <div className="flex w-[360px] flex-col gap-6 pt-2">
        <AmountPopover
          reading={formatMesoUnits(DEMO_DROP_PRICES.oath_of_death)}
          unitWord="메소"
          unit={{ selected: 'base', onSelect: noop }}
          chips={MESO_QUICK_ADDS}
          onChip={noop}
        />
        <AmountPopover reading={null} note="솔 에르다 조각" chips={COUNT_QUICK_ADDS} onChip={noop} />
      </div>
    ),
  },
} satisfies Cards
