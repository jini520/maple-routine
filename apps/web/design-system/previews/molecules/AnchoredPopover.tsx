import { legendPercent } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { formatEok } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'

import { AnchoredPopover, PopoverCaret } from '../../../src/components/molecules/AnchoredPopover'
import type { Cards } from '../../card'
import { CHEONGMYO, SENA, TAYO } from '../../demo'

const noop = () => undefined

/** 계산기 합계 카드의 `그 외 3캐릭터` 줄에 묶인 캐릭터. 금액은 데모 값이다 */
const GROUPED = [
  { name: SENA.name, meso: 1_820_000_000 },
  { name: CHEONGMYO.name, meso: 940_000_000 },
  { name: TAYO.name, meso: 410_000_000 },
]
const TOTAL = 18_000_000_000

/** 앵커를 그린 뒤 그 자리를 재어 열어 둔 `그 외 캐릭터` 팝오버 */
function OpenPopover() {
  const anchor = useRef<HTMLButtonElement>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  useLayoutEffect(() => {
    setRect(anchor.current?.getBoundingClientRect() ?? null)
  }, [])
  return (
    <div className="flex w-[320px] rounded-[24px] bg-panel p-3">
      <button ref={anchor} type="button" aria-expanded={rect !== null} className="flex h-[18px] items-center gap-1.5 rounded-md px-1 text-left hover:bg-hover">
        <span className="text-10 text-text">그 외 3캐릭터</span>
        <ChevronRight size={12} strokeWidth={2.5} aria-hidden="true" className="-mx-1 shrink-0 text-text-muted" />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={anchor} anchorRect={rect} label="그 외 캐릭터" onClose={noop} className="flex flex-col gap-1.5 rounded-[14px] px-3 py-2.5">
          {GROUPED.map((character) => (
            <span key={character.name} className="flex items-center gap-2">
              <span className="text-xs font-bold text-text">{character.name}</span>
              <span className="text-11 text-text-muted tabular-nums">{legendPercent(character.meso, TOTAL)}</span>
              <span className="ml-auto pl-3 text-xs font-bold text-text tabular-nums">{formatEok(character.meso)}</span>
            </span>
          ))}
        </AnchoredPopover>
      )}
    </div>
  )
}

export const cards = {
  PopoverCaret: {
    height: 100,
    render: () => (
      <div className="flex items-start gap-4 pt-2">
        <div className="relative h-12 w-40 rounded-[16px] bg-popover drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)]">
          <PopoverCaret x={28} />
        </div>
        <div className="relative h-12 w-40 rounded-[16px] bg-popover drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)]">
          <PopoverCaret x={80} above />
        </div>
        <div className="relative h-12 w-40 rounded-[16px] bg-panel">
          <PopoverCaret x={28} fill="fill-panel" />
        </div>
      </div>
    ),
  },
  AnchoredPopover: {
    height: 190,
    render: () => <OpenPopover />,
  },
} satisfies Cards
