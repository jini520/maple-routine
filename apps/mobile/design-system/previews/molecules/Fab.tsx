import type { Cards } from '../../card'
import { PlusIcon } from '../../parts/atoms/Icon'
import { Fab } from '../../parts/molecules/Fab'

export const cards: Cards = {
  Fab: {
    height: 110,
    render: () => (
      <div className="flex flex-row p-6">
        <Fab label="아이템 넣기" onPress={() => undefined}>
          <PlusIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
        </Fab>
      </div>
    ),
  },
}
