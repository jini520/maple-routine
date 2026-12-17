import { Wordmark } from '../../../src/components/atoms/Wordmark'
import type { Cards } from '../../card'

export const cards = {
  Wordmark: {
    height: 90,
    render: () => (
      <div className="flex flex-col items-start gap-3">
        <Wordmark height={18} className="text-text" />
        <Wordmark height={16} className="text-text" />
      </div>
    ),
  },
} satisfies Cards
