import type { Cards } from '../../card'
import { DEMO_CHARACTER_IMAGE } from '../../demo'
import { DiskCachedImage } from '../../parts/atoms/DiskCachedImage'

/** 넥슨 캐릭터 그림은 300×300 가운데에 캐릭터가 작게 선다. 그림 상자의 경계가 보이게 카드 바탕을 깐다 */
const SIZES = [48, 120]

export const cards: Cards = {
  DiskCachedImage: {
    height: 180,
    render: () => (
      <div className="flex flex-row items-end gap-4">
        {SIZES.map((size) => (
          <div key={size} className="overflow-hidden rounded-[10px] bg-surface">
            <DiskCachedImage uri={DEMO_CHARACTER_IMAGE} accessibilityLabel="아델" style={{ width: size, height: size }} />
          </div>
        ))}
      </div>
    ),
  },
}
