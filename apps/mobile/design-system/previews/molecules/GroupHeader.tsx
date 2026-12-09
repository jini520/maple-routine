import type { Cards } from '../../card'
import { GroupHeader } from '../../parts/molecules/GroupHeader'

export const cards: Cards = {
  GroupHeader: {
    height: 60,
    render: () => (
      <div className="flex w-[358px] flex-col">
        <GroupHeader label="길드" count="2/3" />
      </div>
    ),
  },
}
