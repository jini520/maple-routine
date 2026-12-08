import { Ellipsis } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'

import { AnchoredPopover, PopoverCaret } from '../../../src/components/molecules/AnchoredPopover'
import { CalculatorMenuItems } from '../../../src/components/organisms/CalculatorCards'
import type { Cards } from '../../card'

const noop = () => undefined

/** 앵커를 그린 뒤 그 자리를 재어 열어 둔 보스 카드 메뉴 */
function OpenMenu() {
  const anchor = useRef<HTMLButtonElement>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  useLayoutEffect(() => {
    setRect(anchor.current?.getBoundingClientRect() ?? null)
  }, [])
  return (
    <div className="flex w-[320px] justify-end rounded-[24px] bg-panel p-3">
      <button
        ref={anchor}
        type="button"
        aria-label="더 보기"
        aria-haspopup="menu"
        aria-expanded={rect !== null}
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-bg text-text-muted hover:bg-hover"
      >
        <Ellipsis size={14} strokeWidth={2.5} aria-hidden="true" />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={anchor} anchorRect={rect} align="end" label="보스 카드 메뉴" onClose={noop} className="rounded-[16px] p-1.5">
          <CalculatorMenuItems canReset onImport={noop} onReset={noop} />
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
    render: () => <OpenMenu />,
  },
} satisfies Cards
