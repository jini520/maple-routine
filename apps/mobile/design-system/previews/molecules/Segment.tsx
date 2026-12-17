import type { Cards } from '../../card'
import { Segment } from '../../parts/molecules/Segment'

/** 남은 스케줄 위젯의 주기 고르개 보기 */
const CYCLES = ['일일', '주간', '월간'] as const
const SIZES = ['sm', 'md', 'lg'] as const

export const cards: Cards = {
  Segment: {
    height: 160,
    render: () => (
      <div className="flex flex-col gap-4">
        {[false, true].map((disabled) => (
          <div key={String(disabled)} className="flex flex-row items-center gap-6">
            <span className="w-16 text-xs text-text-muted">{disabled ? '잠김' : '기본'}</span>
            {SIZES.map((size) => (
              <div key={size} className="flex flex-col items-start gap-1">
                <span className="text-xs text-text-muted">{size}</span>
                <Segment size={size} options={CYCLES} selected="일일" onSelect={() => undefined} disabled={disabled} />
              </div>
            ))}
          </div>
        ))}
      </div>
    ),
  },
}
