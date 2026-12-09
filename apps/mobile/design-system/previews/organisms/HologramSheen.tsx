import type { Cards } from '../../card'
import { HologramSheen } from '../../parts/organisms/HologramSheen'

/** Figma 와 같은 고가 드롭 카드(320 × 140)와 보스 행(320 × 56). 판의 바탕과 내용 사이에 둔다 */
export const cards: Cards = {
  HologramSheen: {
    height: 260,
    render: () => (
      <div className="flex flex-col gap-6">
        <div className="relative h-[140px] w-[320px] rounded-[14px] bg-surface">
          <HologramSheen variant="card" />
        </div>
        <div className="relative h-14 w-[320px] rounded-[10px] bg-surface">
          <HologramSheen variant="row" />
        </div>
      </div>
    ),
  },
}
