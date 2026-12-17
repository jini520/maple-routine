import { Switch } from '../../../src/components/atoms/Switch'
import type { Cards } from '../../card'

export const cards = {
  Switch: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-4">
        <Switch on />
        <Switch on={false} />
        <Switch on size="md" />
        <Switch on={false} size="md" />
      </div>
    ),
  },
} satisfies Cards
