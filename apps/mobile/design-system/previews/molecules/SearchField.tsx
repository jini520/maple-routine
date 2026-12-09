import type { Cards } from '../../card'
import { SearchField } from '../../parts/molecules/SearchField'

export const cards: Cards = {
  SearchField: {
    height: 80,
    render: () => (
      <div className="flex w-[320px] flex-col">
        <SearchField value="" onChange={() => undefined} placeholder="아이템 검색" />
      </div>
    ),
  },
}
