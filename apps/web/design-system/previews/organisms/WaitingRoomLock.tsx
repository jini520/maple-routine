import { WaitingRoomLock } from '../../../src/components/organisms/WaitingRoomLock'
import type { Cards } from '../../card'

export const cards = {
  WaitingRoomLock: {
    height: 312,
    render: () => <WaitingRoomLock ahead={12} etaSeconds={20} />,
  },
} satisfies Cards
