import { LoadingState } from '../../../src/components/molecules/LoadingState'
import type { Cards } from '../../card'

export const cards = {
  LoadingState: {
    height: 170,
    render: () => (
      <div className="flex items-start gap-4">
        <div className="w-[240px]">
          <LoadingState message="불러오고 있어요" />
        </div>
        <div className="flex-1">
          <LoadingState size="page" message="불러오고 있어요" />
        </div>
      </div>
    ),
  },
} satisfies Cards
