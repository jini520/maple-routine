import type { Cards } from '../../card'
import { TextInput } from '../../parts/atoms/TextInput'

export const cards: Cards = {
  TextInput: {
    height: 100,
    render: () => (
      <div className="flex flex-row gap-3">
        <TextInput aria-label="적은 값" value="적은 값" className="w-32 rounded-[10px] bg-surface px-3 py-2 text-sm text-text" />
        <TextInput aria-label="아이템" placeholder="아이템 명" className="w-32 rounded-[10px] bg-surface px-3 py-2 text-sm text-text" />
      </div>
    ),
  },
}
