import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'

import { RepresentativeFigure } from '../../../src/components/molecules/RepresentativeFigure'
import type { Cards } from '../../card'
import { ADELE, KANG_EUNHO } from '../../demo'

export const cards = {
  RepresentativeFigure: {
    height: 150,
    render: () => (
      <div className="flex items-end gap-5">
        <RepresentativeFigure name={ADELE.name} imageUrl={ADELE.imageUrl} unavailable={false} motion={DEFAULT_FIGURE_MOTION} />
        <RepresentativeFigure name={KANG_EUNHO.name} imageUrl={KANG_EUNHO.imageUrl} unavailable motion={DEFAULT_FIGURE_MOTION} />
      </div>
    ),
  },
} satisfies Cards
