import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import { imageSrc } from '../../lib/image-ref'

/** 보이는 그림 수. 넘치면 나머지 개수를 `+N` 칸으로 적는다 */
const MAX_ICONS = 3

/**
 * 보스 줄 이름 끝의 드롭 표시. 기록한 아이템 그림 셋과 나머지 개수다. 앱의 `DropIndicator` 와 같다. 그림은 겹치지 않는다. 특수 스킬
 * 반지는 등급을 그림 아래 모서리에 단다.
 *
 * @example <DropIndicator drops={sortDropsForDisplay(drops)} />
 */
export function DropIndicator({ drops }: { readonly drops: readonly RecordedDrop[] }) {
  const shown = drops.slice(0, MAX_ICONS)
  const extra = drops.length - shown.length
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      {shown.map((drop, index) => {
        const icon = dropItemIconOf(drop.itemKey)
        return (
          <span key={`${drop.itemKey ?? drop.itemName}-${index}`} className="relative size-6 shrink-0">
            {icon === null ? (
              <span className="block size-6 rounded-md bg-hover" />
            ) : (
              <img src={imageSrc(icon)} alt={drop.itemName} className="size-6 object-contain" />
            )}
            {drop.ringLevel === undefined ? null : (
              <span className="absolute -right-0.5 -bottom-1 rounded-full bg-accent px-0.5 text-9 leading-none font-bold text-on-accent">
                lv{drop.ringLevel}
              </span>
            )}
          </span>
        )
      })}
      {extra > 0 ? (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-control-track px-1 text-xs font-bold text-text-muted tabular-nums">
          +{extra}
        </span>
      ) : null}
    </span>
  )
}

/**
 * 드롭이 없는 보스 줄의 `＋ 드롭 추가` 칩. 줄 이름 묶음이 버튼이라 칩은 그림이다.
 *
 * @example <DropAddChip />
 */
export function DropAddChip() {
  return (
    <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-accent-ink">＋ 드롭 추가</span>
  )
}
