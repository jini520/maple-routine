import { bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { SHARE_PERCENT_TOTAL, type PartyShares } from '@maple-routine/core/lib/boss/party-shares'

import { PartyShareSummary } from '../../../src/components/molecules/PartyShareSummary'
import type { Cards } from '../../card'
import { ADELE } from '../../demo'

const noop = () => undefined

const EVEN: PartyShares = { myShare: null, sharesTotal: null, splitFeePercent: null }
const RATIO: PartyShares = { myShare: 67_000, sharesTotal: SHARE_PERCENT_TOTAL, splitFeePercent: null }
const EXCLUDED: PartyShares = { ...EVEN, excluded: true }

export const cards = {
  PartyShareSummary: {
    height: 120,
    render: () => {
      const name = bossShortNameOf('bardrix', 'bardrix')
      const row = `${ADELE.name} ${name}`
      return (
        <div className="flex flex-col gap-4">
          <div className="flex w-fit items-center gap-3 rounded-xl bg-media-surface px-[11px] py-2">
            <PartyShareSummary label={name} partySize={1} crystal={EVEN} onPress={noop} />
            <PartyShareSummary label={name} partySize={3} crystal={EVEN} onPress={noop} />
            <PartyShareSummary label={name} partySize={3} crystal={RATIO} onPress={noop} />
            <PartyShareSummary label={name} partySize={1} crystal={EXCLUDED} onPress={noop} />
          </div>
          <div className="flex items-center gap-5">
            <PartyShareSummary editMark="text" label={row} partySize={2} crystal={EVEN} onPress={noop} />
            <PartyShareSummary editMark="text" label={row} partySize={1} crystal={EVEN} overCrystalLimit onPress={noop} />
            <PartyShareSummary editMark="text" label={row} partySize={1} crystal={EVEN} disabled onPress={noop} />
          </div>
        </div>
      )
    },
  },
} satisfies Cards
