import type { Cards } from '../../card'
import { Button } from '../../parts/atoms/Button'

const VARIANTS = ['primary', 'text', 'tint', 'soft', 'dangerText'] as const
const SIZES = ['md', 'sm'] as const

export const cards: Cards = {
  Button: {
    height: 300,
    render: () => (
      <div className="flex flex-col gap-4">
        {[false, true].flatMap((busy) =>
          SIZES.map((size) => (
            <div key={`${size}${busy}`} className="flex flex-row items-center gap-3">
              {VARIANTS.map((variant) => (
                <Button key={variant} variant={variant} size={size} busy={busy} onPress={() => undefined}>
                  확인
                </Button>
              ))}
            </div>
          )),
        )}
      </div>
    ),
  },
}
