import { PhoneFirstSyncWindow } from '../../../src/components/organisms/PhoneFirstSyncWindow'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  PhoneFirstSyncWindow: {
    height: 620,
    render: () => <PhoneFirstSyncWindow notYet checking={false} onRecheck={noop} onStartWithoutPhone={noop} />,
  },
} satisfies Cards
