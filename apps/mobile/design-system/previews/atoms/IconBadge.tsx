import type { Cards } from '../../card'
import { MegaphoneIcon } from '../../parts/atoms/Icon'
import { IconBadge } from '../../parts/atoms/IconBadge'

const TONES = ['primary', 'secondary', 'third', 'error', 'muted'] as const
const SIZES = [32, 40, 48, 64] as const

export const cards: Cards = {
  IconBadge: {
    height: 440,
    render: () => (
      <div className="flex flex-col gap-4">
        {TONES.map((tone) => (
          <div key={tone} className="flex flex-row items-center gap-3">
            {[false, true].flatMap((busy) =>
              SIZES.map((size) => <IconBadge key={`${size}${busy}`} icon={MegaphoneIcon} tone={tone} size={size} busy={busy} />),
            )}
          </div>
        ))}
      </div>
    ),
  },
}
