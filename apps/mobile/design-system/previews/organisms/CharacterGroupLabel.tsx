import type { Cards } from '../../card'
import { ADELE, CHEONGMYO, JINGYEOK_CANNON } from '../../demo'
import { View } from '../../native'
import { CharacterGroupLabel } from '../../parts/organisms/CharacterGroupLabel'

export const cards: Cards = {
  CharacterGroupLabel: {
    height: 90,
    render: () => (
      <View className="flex-row items-start gap-6 pt-4">
        {[ADELE, JINGYEOK_CANNON, CHEONGMYO].map((character) => (
          <CharacterGroupLabel key={character.ocid} name={character.name} imageUrl={character.imageUrl} />
        ))}
        <CharacterGroupLabel name={ADELE.name} imageUrl={null} />
        <CharacterGroupLabel name="여섯글자이름" imageUrl={null} />
      </View>
    ),
  },
}
