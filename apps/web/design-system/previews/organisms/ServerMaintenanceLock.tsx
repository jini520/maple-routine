import { ServerMaintenanceLock } from '../../../src/components/organisms/ServerMaintenanceLock'
import type { Cards } from '../../card'

export const cards = {
  ServerMaintenanceLock: {
    height: 260,
    render: () => <ServerMaintenanceLock until={Date.parse('2026-12-08T18:00:00+09:00')} />,
  },
} satisfies Cards
