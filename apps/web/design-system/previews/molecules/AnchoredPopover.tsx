import { legendPercent, totalLegendRows } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { autoFeeFrom } from '@maple-routine/core/features/mvp-grade/store'
import { formatEok, totalPayoutMeso } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'

import { AnchoredPopover, PopoverCaret } from '../../../src/components/molecules/AnchoredPopover'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS, DEMO_FEE_CONTEXT, DEMO_WEEKLY_BOSSES, demoPartySize } from '../../demo'

const noop = () => undefined
const NOW = new Date('2026-12-08T12:00:00+09:00')

/**
 * 데모 캐릭터 여섯이 모두 데모 주간 보스를 고른 계산기 합계 카드의 범례 줄. 여섯부터 금액이 작은 쪽이 `그 외` 줄로 묶인다. 게임 데이터를
 * 읽으므로 모듈을 읽을 때가 아니라 그릴 때 센다
 */
function legendRows() {
  return totalLegendRows(
    DEMO_CHARACTERS.map((character) => ({
      ocid: character.ocid,
      name: character.name,
      meso: totalPayoutMeso(
        DEMO_WEEKLY_BOSSES.map(([bossKey, difficulty]) => ({
          bossKey,
          difficulty,
          partySize: demoPartySize(character.ocid, bossKey),
          shares: { myShare: null, sharesTotal: null, splitFeePercent: null },
        })),
        NOW,
        autoFeeFrom(DEMO_FEE_CONTEXT, character.ocid, getCurrentKstDateKey(NOW)).percent,
      ),
    })),
  )
}

/** 앵커를 그린 뒤 그 자리를 재어 열어 둔 `그 외 n캐릭터` 팝오버 */
function OpenPopover() {
  const anchor = useRef<HTMLButtonElement>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const rows = legendRows()
  const total = rows.reduce((sum, row) => sum + row.meso, 0)
  const grouped = rows.find((row) => row.grouped !== undefined)
  useLayoutEffect(() => {
    setRect(anchor.current?.getBoundingClientRect() ?? null)
  }, [])
  return (
    <div className="flex w-[320px] rounded-[24px] bg-panel p-3">
      <button ref={anchor} type="button" aria-expanded={rect !== null} className="flex h-[18px] items-center gap-1.5 rounded-md px-1 text-left hover:bg-hover">
        <span className="text-10 text-text">{grouped?.name}</span>
        <ChevronRight size={12} strokeWidth={2.5} aria-hidden="true" className="-mx-1 shrink-0 text-text-muted" />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={anchor} anchorRect={rect} label="그 외 캐릭터" onClose={noop} className="flex flex-col gap-1.5 rounded-[14px] px-3 py-2.5">
          {(grouped?.grouped ?? []).map((character) => (
            <span key={character.ocid} className="flex items-center gap-2">
              <span className="text-xs font-bold text-text">{character.name}</span>
              <span className="text-11 text-text-muted tabular-nums">{legendPercent(character.meso, total)}</span>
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
