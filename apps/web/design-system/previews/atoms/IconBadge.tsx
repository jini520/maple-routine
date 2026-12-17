import { AlertTriangle, Bell, KeyRound } from 'lucide-react'

import { IconBadge } from '../../../src/components/atoms/IconBadge'
import { ProfitIcon } from '../../../src/components/atoms/icons'
import type { Cards } from '../../card'

export const cards = {
  IconBadge: {
    height: 90,
    render: () => (
      <div className="flex items-center gap-3">
        <IconBadge icon={KeyRound} tone="accent" size={32} />
        <IconBadge icon={AlertTriangle} tone="rise" size={32} />
        <IconBadge icon={Bell} tone="muted" size={32} />
        <IconBadge icon={Bell} tone="accent" size={40} />
        <IconBadge icon={ProfitIcon} tone="accent" size={48} />
      </div>
    ),
  },
} satisfies Cards
