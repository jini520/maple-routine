'use client'

import { activeDifficultiesNow } from '@maple-routine/core/lib/boss/bosses'
import type { RefObject } from 'react'

import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { AnchoredPopover } from './AnchoredPopover'

/**
 * 선택 줄의 초상을 누르면 뜨는 난이도 캡슐. 앱의 `BossDifficultyPopover` 와 같다. 그 보스의 지금 난이도 배지와 `제거` 가 한 줄이고, 고른
 * 난이도는 선명하고 나머지는 흐리다. 테두리로 고름을 가르지 않는다.
 *
 * @example
 * {rect === null ? null : <BossDifficultyPopover anchor={ref} anchorRect={rect} bossKey="swoo" difficulty="hard" onSelect={…} onRemove={…} onClose={close} />}
 */
export function BossDifficultyPopover({
  anchor,
  anchorRect,
  bossKey,
  difficulty,
  onSelect,
  onRemove,
  onClose,
}: {
  readonly anchor: RefObject<HTMLElement | null>
  readonly anchorRect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  readonly bossKey: string
  readonly difficulty: string
  readonly onSelect: (difficulty: string) => void
  readonly onRemove: () => void
  readonly onClose: () => void
}) {
  return (
    <AnchoredPopover
      anchor={anchor}
      anchorRect={anchorRect}
      label="난이도 고르기"
      onClose={onClose}
      className="flex items-center gap-[5px] rounded-full px-1.5 py-[5px]"
    >
      {activeDifficultiesNow(bossKey).map((one) => (
        <button
          key={one}
          type="button"
          aria-pressed={one === difficulty}
          onClick={() => onSelect(one)}
          className={one === difficulty ? '' : 'opacity-35 hover:opacity-70'}
        >
          <DifficultyBadge difficulty={one} size="md" />
        </button>
      ))}
      <button type="button" onClick={onRemove} className="px-1.5 text-xs font-semibold text-rise">
        제거
      </button>
    </AnchoredPopover>
  )
}
