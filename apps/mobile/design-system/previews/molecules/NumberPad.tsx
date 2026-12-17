import type { Cards } from '../../card'
import { NumberPad } from '../../parts/molecules/NumberPad'

const none = (): void => undefined

export const cards: Cards = {
  NumberPad: {
    height: 300,
    width: 360,
    render: () => (
      <div className="flex flex-col gap-3">
        <span className="text-xs text-text-muted">기본</span>
        <NumberPad onDigit={none} onBackspace={none} onConfirm={none} />
        <span className="text-xs text-text-muted">소수점</span>
        <NumberPad onDigit={none} onBackspace={none} onConfirm={none} onDecimal={none} />
      </div>
    ),
  },
}
