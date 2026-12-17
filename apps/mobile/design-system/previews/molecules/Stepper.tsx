import type { Cards } from '../../card'
import { Stepper } from '../../parts/molecules/Stepper'

/** 보기 값. 6 은 두 버튼이 다 눌리고, 1 은 가장 작은 값이라 `−` 가 막힌다 */
const VALUES = [6, 1] as const
const SIZES = ['sm', 'md'] as const

export const cards: Cards = {
  Stepper: {
    height: 130,
    render: () => (
      <div className="flex flex-col gap-4">
        {VALUES.map((value) => (
          <div key={value} className="flex flex-row items-center gap-6">
            <span className="w-20 text-xs text-text-muted">{value === 1 ? '가장 작은 값' : '기본'}</span>
            {SIZES.map((size) => (
              <div key={size} className="flex flex-col items-start gap-1">
                <span className="text-xs text-text-muted">{size}</span>
                <Stepper label="파티 인원" size={size} value={value} onChange={() => undefined} />
              </div>
            ))}
          </div>
        ))}
      </div>
    ),
  },
}
