import type { Cards } from '../../card'
import { LoadingState } from '../../parts/molecules/LoadingState'

export const cards: Cards = {
  LoadingState: {
    height: 180,
    width: 680,
    render: () => (
      <div className="flex flex-row items-start gap-6">
        {(['inline', 'page'] as const).map((size) => (
          <div key={size} className="flex w-[320px] flex-col">
            <LoadingState message="불러오는 중" size={size} />
          </div>
        ))}
      </div>
    ),
  },
}
