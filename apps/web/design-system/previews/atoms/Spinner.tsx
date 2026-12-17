import { Spinner } from '../../../src/components/atoms/Spinner'
import type { Cards } from '../../card'

export const cards = {
  Spinner: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-4">
        <span className="flex h-10 items-center rounded-full bg-accent px-4 text-on-accent">
          <Spinner size={16} inButton />
        </span>
        <Spinner size={20} />
        <Spinner size={24} />
        <Spinner size={32} />
      </div>
    ),
  },
} satisfies Cards
