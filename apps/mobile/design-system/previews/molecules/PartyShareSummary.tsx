import { findBoss } from '@maple-routine/core/lib/boss/bosses'
import type { PartyShares } from '@maple-routine/core/lib/boss/party-shares'

import type { Cards } from '../../card'
import { ADELE, demoPartySize } from '../../demo'
import { PartyShareSummary } from '../../parts/molecules/PartyShareSummary'

/** 데모 첫 캐릭터의 선택받은 세렌. 데모 파티 인원이 셋이다 */
const BOSS_KEY = 'chosen_seren'
/** 비율을 정하지 않은 균등 분배 */
const EVEN: PartyShares = { myShare: null, sharesTotal: null, splitFeePercent: null }
const ROWS = [
  { size: 'md', editMark: 'text' },
  { size: 'sm', editMark: 'text' },
  { size: 'md', editMark: 'pencil' },
] as const

export const cards: Cards = {
  PartyShareSummary: {
    height: 160,
    render: () => (
      <div className="flex flex-col gap-6">
        {ROWS.map((row) => (
          <div key={`${row.size}-${row.editMark}`} className="flex flex-row items-center gap-6">
            {(['start', 'end'] as const).map((side) => (
              <PartyShareSummary
                key={side}
                label={findBoss(BOSS_KEY)?.name ?? BOSS_KEY}
                partySize={demoPartySize(ADELE.ocid, BOSS_KEY)}
                crystal={EVEN}
                size={row.size}
                editMark={row.editMark}
                side={side}
                onPress={() => undefined}
              />
            ))}
          </div>
        ))}
      </div>
    ),
  },
}
