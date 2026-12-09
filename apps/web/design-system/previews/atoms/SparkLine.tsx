import { SparkLine } from '../../../src/components/atoms/SparkLine'
import type { Cards } from '../../card'

const RISING = [3, 5, 4, 6, 5, 8, 7, 9]
const FALLING = [...RISING].reverse()

export const cards = {
  SparkLine: {
    height: 130,
    render: () => (
      <div className="flex flex-col items-start gap-3">
        <div className="flex items-center gap-4">
          <SparkLine values={RISING} width={56} height={20} className="text-rise" />
          <SparkLine values={FALLING} width={64} height={32} inset={3} className="text-fall" />
          <SparkLine values={[]} width={56} height={20} className="text-text-muted" />
        </div>
        <SparkLine values={RISING} width={372} height={48} strokeWidth={2} inset={5} fillOpacity={0.12} endDotRadius={3} className="text-rise" />
      </div>
    ),
  },
} satisfies Cards
