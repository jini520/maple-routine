import { NameLockup } from '../../../src/components/molecules/NameLockup'
import type { Cards } from '../../card'

export const cards = {
  NameLockup: {
    height: 80,
    render: () => <NameLockup />,
  },
} satisfies Cards
