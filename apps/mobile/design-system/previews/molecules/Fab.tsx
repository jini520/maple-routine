import type { Cards } from '../../card'
import { PlusIcon, UsersIcon } from '../../parts/atoms/Icon'
import { Fab, FabCountBadge } from '../../parts/molecules/Fab'

export const cards: Cards = {
  Fab: {
    height: 110,
    render: () => (
      <div className="flex flex-row gap-6 p-6">
        <Fab label="아이템 넣기" onPress={() => undefined}>
          <PlusIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
        </Fab>
        <div className="relative">
          <Fab label="파티 시간 정하기, 시간 미정 2개" onPress={() => undefined}>
            <UsersIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
          </Fab>
          <FabCountBadge testID="fab-count-badge" count={2} />
        </div>
      </div>
    ),
  },
}
