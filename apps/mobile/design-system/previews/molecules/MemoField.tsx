import { cardWidth, type Cards } from '../../card'
import { MemoField } from '../../parts/molecules/MemoField'

/** 한 장면의 폭 */
const COLUMN_WIDTH = 320

export const cards: Cards = {
  MemoField: {
    height: 110,
    width: cardWidth(COLUMN_WIDTH * 2 + 24),
    render: () => (
      <div className="flex flex-row items-start gap-6">
        {['', '메모 내용'].map((memo) => (
          <div key={memo} className="flex flex-col" style={{ width: COLUMN_WIDTH }}>
            <MemoField memo={memo} onPress={() => undefined} />
          </div>
        ))}
      </div>
    ),
  },
}
