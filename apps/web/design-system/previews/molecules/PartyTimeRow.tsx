import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'

import { PartyTimeRow } from '../../../src/components/molecules/PartyTimeRow'
import type { Cards } from '../../card'
import { SENA, TAYO } from '../../demo'

const WEEK = '2026-11-26'

/** 매주 시간을 정하는 파티 둘. 세렌은 이번 주 시간 미정이고, 림보는 일요일 18:00 으로 정했다 */
const SEREN: Party = { id: 'seren', bosses: [{ bossKey: 'chosen_seren', difficulty: 'extreme', ocid: TAYO.ocid }], leadMinutes: 10 }
const LIMBO: Party = { id: 'limbo', bosses: [{ bossKey: 'limbo', difficulty: 'extreme', ocid: SENA.ocid }], leadMinutes: 30 }
const LIMBO_TIME: PartyAppointment = {
  id: 'limbo-time',
  bosses: LIMBO.bosses,
  timeKst: '18:00',
  durationMinutes: 150,
  leadMinutes: 30,
  schedule: { type: 'once', dateKey: '2026-11-29' },
  exceptions: {},
  partyId: LIMBO.id,
}

const noop = (): void => undefined

export const cards = {
  PartyTimeRow: {
    height: 186,
    render: () => (
      <div className="flex w-[432px] flex-col gap-1.5">
        <PartyTimeRow party={SEREN} characterNames={TAYO.name} occurrence={null} onClick={noop} />
        <PartyTimeRow party={LIMBO} characterNames={SENA.name} occurrence={occurrencesInWeek([LIMBO_TIME], WEEK)[0]!} onClick={noop} />
      </div>
    ),
  },
} satisfies Cards
