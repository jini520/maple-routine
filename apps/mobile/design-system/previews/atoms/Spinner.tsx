import type { Cards } from '../../card'
import { Spinner } from '../../parts/atoms/Spinner'

/** 쓰는 자리마다의 크기. 버튼 안 16 · 모달 18~20 · 영역과 화면 24~32 */
const SIZES = [16, 18, 20, 24, 32]

export const cards: Cards = {
  Spinner: {
    height: 140,
    render: () => (
      <div className="flex flex-col gap-4">
        <div className="flex flex-row items-center gap-4">
          {SIZES.map((size) => (
            <Spinner key={size} size={size} />
          ))}
        </div>
        <div className="flex h-8 w-16 flex-row items-center justify-center rounded-full bg-primary">
          <Spinner size={16} className="text-on-primary" inButton />
        </div>
      </div>
    ),
  },
}
