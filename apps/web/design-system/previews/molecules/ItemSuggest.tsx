import { catalogMatches, inventoryCatalog } from '@maple-routine/core/features/inventory/catalog'

import { ItemSuggest } from '../../../src/components/molecules/ItemSuggest'
import type { Cards } from '../../card'

const noop = () => undefined

/** 가계부 아이템 이름 칸의 줄 수(`CashbookFields` 의 `SUGGEST_ROWS`) */
const ROWS = 5

export const cards = {
  ItemSuggest: {
    height: 370,
    render: () => {
      const typed = '익셉셔널'
      const matches = catalogMatches(inventoryCatalog(), typed)
      const rows = matches.slice(0, ROWS).map((match) => ({ key: match.key, name: match.name, icon: match.icon }))
      return (
        <div className="flex w-[436px] flex-col gap-6 pt-2">
          <ItemSuggest typed={typed} rows={rows} more={matches.length - rows.length} active={0} onPick={noop} onTypeOwn={noop} />
          <ItemSuggest typed="크로노스 망토" rows={[]} more={0} active={0} onPick={noop} onTypeOwn={noop} />
        </div>
      )
    },
  },
} satisfies Cards
