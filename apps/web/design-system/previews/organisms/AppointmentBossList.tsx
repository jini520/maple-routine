import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import { AppointmentBossList, type AppointmentCharacter } from '../../../src/components/organisms/AppointmentBossList'
import type { Cards } from '../../card'
import { ADELE, CHEONGMYO, DEMO_CHARACTERS, SENA, type DemoCharacter } from '../../demo'

const noop = () => undefined

function boss(character: DemoCharacter, bossKey: string, difficulty: string): PartyAppointmentBoss {
  return { bossKey, difficulty, ocid: character.ocid }
}

/** 데모 파티 약속 둘의 보스. 보스는 fixture 의 결정석 가격이 높은 차례다 */
const EDITING: readonly PartyAppointmentBoss[] = [boss(ADELE, 'guardian_kalos', 'extreme'), boss(SENA, 'radiant_malefic_star', 'hard')]
const READING: readonly PartyAppointmentBoss[] = [boss(CHEONGMYO, 'kaling', 'extreme'), boss(CHEONGMYO, 'bellona', 'hard')]

const CHARACTERS: ReadonlyMap<string, AppointmentCharacter> = new Map(
  DEMO_CHARACTERS.map((character) => [character.ocid, { name: character.name, imageUrl: character.imageUrl, worldKey: character.worldKey }]),
)

export const cards = {
  AppointmentBossList: {
    height: 340,
    render: () => (
      <div className="flex w-[661px] flex-col gap-6">
        <AppointmentBossList bosses={EDITING} characters={CHARACTERS} onChange={noop} onAdd={noop} />
        <AppointmentBossList readOnly bosses={READING} characters={CHARACTERS} onChange={noop} onAdd={noop} />
      </div>
    ),
  },
} satisfies Cards
