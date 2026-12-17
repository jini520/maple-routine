import { CharacterFace } from '../../../src/components/molecules/CharacterFace'
import type { Cards } from '../../card'
import { ADELE, JINGYEOK_CANNON, KANG_EUNHO, SENA } from '../../demo'

export const cards = {
  CharacterFace: {
    height: 130,
    render: () => (
      <div className="flex items-end gap-5 pt-10">
        <CharacterFace imageUrl={ADELE.imageUrl} name={ADELE.name} size={44} overFrame mirrored />
        <CharacterFace imageUrl={KANG_EUNHO.imageUrl} name={KANG_EUNHO.name} size={32} overFrame mirrored />
        <CharacterFace imageUrl={JINGYEOK_CANNON.imageUrl} name={JINGYEOK_CANNON.name} size={32} />
        <CharacterFace imageUrl={SENA.imageUrl} name={SENA.name} size={32} mirrored unavailable />
        <CharacterFace imageUrl={null} name="" size={32} />
      </div>
    ),
  },
} satisfies Cards
