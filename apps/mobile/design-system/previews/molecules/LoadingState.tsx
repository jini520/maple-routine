import { cardWidth, type Cards } from '../../card'
import { LoadingState } from '../../parts/molecules/LoadingState'

/** 한 장면의 폭 */
const COLUMN_WIDTH = 320

export const cards: Cards = {
  LoadingState: {
    height: 180,
    width: cardWidth(COLUMN_WIDTH * 2 + 24),
    render: () => (
      <div className="flex flex-row items-start gap-6">
        {(['inline', 'page'] as const).map((size) => (
          <div key={size} className="flex flex-col" style={{ width: COLUMN_WIDTH }}>
            <LoadingState message="불러오는 중" size={size} />
          </div>
        ))}
      </div>
    ),
  },
}
