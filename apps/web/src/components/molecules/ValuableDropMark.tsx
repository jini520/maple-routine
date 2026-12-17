import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import { AURORA } from '@maple-routine/tokens/aurora'

import { imageSrc } from '../../lib/image-ref'
import { AuroraText } from '../atoms/AuroraText'

/** 보이는 그림 수. 넘치면 나머지 개수를 `+N` 으로 적는다 */
const MAX_ICONS = 3
/** 그림 뒤의 거의 안 보이는 오로라 빛. 그림(20)보다 커야 가장자리로 번져 보이고, 그림을 덮지 않을 만큼만 옅다 */
const GLOW = `radial-gradient(circle, ${AURORA.cyan}2e 0%, ${AURORA.lilac}14 50%, ${AURORA.lilac}00 70%)`

/**
 * 고가 드롭 표시. 먹은 고가 아이템 그림을 틀 없이 늘어놓고 나머지 개수를 오로라 글자로 적는 줄. 앱의 `ValuableDropMark` 와 같다. 그림은
 * 겹치지 않는다. 겹치면 무엇을 먹었는지 알아보기 어렵다.
 *
 * @example <ValuableDropMark drops={summary.valuableDrops} label="고가 드롭" />
 */
export function ValuableDropMark({ drops, label }: { readonly drops: readonly RecordedDrop[]; readonly label: string }) {
  const shown = drops.slice(0, MAX_ICONS)
  const extra = drops.length - shown.length
  return (
    <span role="img" aria-label={label} data-valuable-mark="" className="flex items-center gap-1">
      {shown.map((drop, index) => {
        const icon = dropItemIconOf(drop.itemKey)
        return (
          <span key={`${drop.itemKey ?? drop.itemName}-${index}`} className="relative size-5 shrink-0">
            <span aria-hidden="true" className="absolute -inset-[5px] rounded-full" style={{ backgroundImage: GLOW }} />
            {icon === null ? (
              <span className="relative block size-5 rounded-md bg-hover" />
            ) : (
              <img src={imageSrc(icon)} alt="" className="relative size-5 object-contain" />
            )}
          </span>
        )
      })}
      {extra > 0 ? <AuroraText className="ml-px text-11 font-bold tabular-nums">+{extra}</AuroraText> : null}
    </span>
  )
}
