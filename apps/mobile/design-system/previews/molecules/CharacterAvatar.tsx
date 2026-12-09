import type { Cards } from '../../card'
import { ADELE } from '../../demo'
import { View } from '../../native'
import { CharacterAvatar, UnknownCharacterFace } from '../../parts/molecules/CharacterAvatar'

/** Figma 의 얼굴 원 지름 */
const SIZE = 40

export const cards: Cards = {
  CharacterAvatar: {
    height: 130,
    render: () => (
      <View className="flex-row items-end gap-5" style={{ paddingTop: SIZE }}>
        <CharacterAvatar imageUrl={null} name="" size={SIZE} className="bg-surface-2" />
        <CharacterAvatar imageUrl={null} name="" size={SIZE} fallback={<UnknownCharacterFace size={SIZE} />} />
        <CharacterAvatar imageUrl={ADELE.imageUrl} name={ADELE.name} size={SIZE} unavailable />
        <CharacterAvatar imageUrl={ADELE.imageUrl} name={ADELE.name} size={SIZE} />
        <CharacterAvatar imageUrl={ADELE.imageUrl} name={ADELE.name} size={SIZE} overFrame mirrored />
      </View>
    ),
  },
}
