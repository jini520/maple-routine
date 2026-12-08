import { GameDataFailedLock } from '../../../src/components/organisms/GameDataFailedLock'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  GameDataFailedLock: {
    height: 340,
    render: () => <GameDataFailedLock onRetry={noop} />,
  },
} satisfies Cards
