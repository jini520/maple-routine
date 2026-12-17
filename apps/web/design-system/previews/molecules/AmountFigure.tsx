import { AmountFigure } from '../../../src/components/molecules/AmountFigure'
import type { Cards } from '../../card'
import { DEMO_DROP_PRICES } from '../../demo'

export const cards = {
  AmountFigure: {
    height: 160,
    render: () => (
      <div className="flex w-[320px] flex-col gap-3">
        <AmountFigure value={DEMO_DROP_PRICES.oath_of_death} unit="메소" />
        <AmountFigure value={DEMO_DROP_PRICES.whisper_of_origin} unit="메소" approximate />
        <AmountFigure value={0} unit="메소" />
      </div>
    ),
  },
} satisfies Cards
