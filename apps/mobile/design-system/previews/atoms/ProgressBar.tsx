import type { Cards } from '../../card'
import { ProgressBar } from '../../parts/atoms/ProgressBar'

const TONES = ['primary', 'third'] as const
const HEIGHTS = ['base', 'thin'] as const

export const cards: Cards = {
  ProgressBar: {
    height: 100,
    render: () => (
      <div className="flex flex-col gap-4">
        {HEIGHTS.map((height) => (
          <div key={height} className="flex flex-row gap-6">
            {TONES.map((tone) => (
              <div key={tone} className="w-44">
                <ProgressBar percent={60} tone={tone} height={height} />
              </div>
            ))}
          </div>
        ))}
      </div>
    ),
  },
}
