import type { Cards } from '../../card'
import { MemoField } from '../../parts/molecules/MemoField'

export const cards: Cards = {
  MemoField: {
    height: 110,
    width: 680,
    render: () => (
      <div className="flex flex-row items-start gap-6">
        {['', '메모 내용'].map((memo) => (
          <div key={memo} className="flex w-[320px] flex-col">
            <MemoField memo={memo} onPress={() => undefined} />
          </div>
        ))}
      </div>
    ),
  },
}
