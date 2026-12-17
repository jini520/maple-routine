import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'

import type { Cards } from '../../card'
import { Badge } from '../../parts/atoms/Badge'

const COLORS = ['primary', 'third', 'secondary', 'secondarySolid', 'rise', 'fall', 'muted', 'neutral', 'disabled', 'error'] as const
const DIFFICULTIES = ['easy', 'normal', 'hard', 'chaos', 'extreme'] as const
const SIZES = ['md', 'sm', 'xs'] as const

export const cards: Cards = {
  Badge: {
    height: 380,
    render: () => (
      <div className="flex flex-col gap-3">
        {[...COLORS, ...DIFFICULTIES].map((variant) => (
          <div key={variant} className="flex flex-row items-center gap-2">
            <span className="w-28 text-xs text-text-muted">{variant}</span>
            {SIZES.map((size) => (
              <Badge key={size} variant={variant} size={size}>
                {variant in DIFFICULTY_NAME ? DIFFICULTY_NAME[variant as keyof typeof DIFFICULTY_NAME] : '배지'}
              </Badge>
            ))}
          </div>
        ))}
      </div>
    ),
  },
}
