import { WorldEmblem } from '../../../src/components/atoms/WorldEmblem'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS } from '../../demo'

export const cards = {
  WorldEmblem: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-3">
        {[...new Set(DEMO_CHARACTERS.map((character) => character.worldKey))].map((worldKey) => (
          <WorldEmblem key={worldKey} worldKey={worldKey} height={16} />
        ))}
      </div>
    ),
  },
} satisfies Cards
