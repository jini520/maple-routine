import { BOSS_DIFFICULTIES } from '@maple-routine/core/types/scheduler'

import { DifficultyBadge } from '../../../src/components/atoms/DifficultyBadge'
import type { Cards } from '../../card'

const SIZES = ['card', 'md', 'sm', 'xs'] as const

export const cards = {
  DifficultyBadge: {
    height: 160,
    render: () => (
      <div className="flex flex-col items-start gap-3">
        {SIZES.map((size) => (
          <div key={size} className="flex items-center gap-2">
            {BOSS_DIFFICULTIES.map((difficulty) => (
              <DifficultyBadge key={difficulty} difficulty={difficulty} size={size} />
            ))}
            {size === 'card' ? <DifficultyBadge difficulty="extreme" size="card" chevron /> : null}
          </div>
        ))}
      </div>
    ),
  },
} satisfies Cards
