import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import { OccurrenceGroup, OccurrenceGroupHead } from '../../../src/components/molecules/OccurrenceGroup'
import type { Cards } from '../../card'
import { ADELE, CHEONGMYO, KANG_EUNHO, SENA, type DemoCharacter } from '../../demo'

interface Group {
  readonly character: DemoCharacter
  readonly bosses: readonly PartyAppointmentBoss[]
}

function group(character: DemoCharacter, picks: readonly (readonly [string, string])[]): Group {
  return { character, bosses: picks.map(([bossKey, difficulty]) => ({ bossKey, difficulty, ocid: character.ocid })) }
}

/** 데모 파티 약속의 캐릭터와 보스. 보스는 fixture 의 결정석 가격이 높은 차례다 */
const WEEK: readonly Group[] = [
  group(ADELE, [
    ['bardrix', 'extreme'],
    ['limbo', 'extreme'],
  ]),
  group(KANG_EUNHO, [['jupiter', 'hard']]),
  group(CHEONGMYO, [
    ['kaling', 'extreme'],
    ['bellona', 'hard'],
  ]),
]

const PAIR: readonly Group[] = [group(ADELE, [['guardian_kalos', 'extreme']]), group(SENA, [['radiant_malefic_star', 'hard']])]

export const cards = {
  OccurrenceGroupHead: {
    height: 90,
    render: () => (
      <div className="flex w-fit items-start gap-4 rounded-2xl bg-field px-2.5 py-2">
        {[ADELE, KANG_EUNHO].map((character) => (
          <OccurrenceGroupHead key={character.ocid} name={character.name} imageUrl={character.imageUrl} worldKey={character.worldKey} />
        ))}
        <OccurrenceGroupHead name="여섯글자이름" imageUrl={null} worldKey={null} />
      </div>
    ),
  },
  OccurrenceGroup: {
    height: 190,
    width: 1000,
    render: () => (
      <div className="flex flex-col gap-4">
        <div className="flex w-[926px] flex-wrap gap-1.5">
          {WEEK.map(({ character, bosses }) => (
            <OccurrenceGroup key={character.ocid} name={character.name} imageUrl={character.imageUrl} worldKey={character.worldKey} bosses={bosses} />
          ))}
        </div>
        <div className="flex w-[280px] flex-wrap gap-1.5">
          {PAIR.map(({ character, bosses }) => (
            <OccurrenceGroup
              key={character.ocid}
              name={character.name}
              imageUrl={character.imageUrl}
              worldKey={character.worldKey}
              bosses={bosses}
              fit="pair"
            />
          ))}
        </div>
      </div>
    ),
  },
} satisfies Cards
