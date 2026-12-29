import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { shiftDateKey } from '@maple-routine/core/lib/calendar'
import type { ReactNode } from 'react'

import { CalendarPopover } from '../../../src/components/organisms/CalendarPopover'
import type { Cards } from '../../card'

const noop = () => undefined
const TODAY = '2026-12-08'
const NO_ANCHOR = { current: null }
/** 팝오버를 상자 왼쪽 위(8, 8)에 놓는 알약 자리 */
const ANCHOR_RECT = { left: 8, right: 256, bottom: 2 }

/** `transform` 을 든 상자 기준으로 `fixed` 팝오버를 세우는 틀 */
function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <div className="relative shrink-0" style={{ width: 264, height: 260, transform: 'translateZ(0)' }}>
      {children}
    </div>
  )
}

export const cards = {
  CalendarPopover: {
    height: 300,
    // 달력 셋(264)과 사이 24 둘, 카드 둘레 16 둘
    width: 880,
    render: () => (
      <div className="flex flex-wrap gap-6">
        <Frame>
          <CalendarPopover anchor={NO_ANCHOR} anchorRect={ANCHOR_RECT} selected={TODAY} min={historyFloorDateKey(TODAY)} max={TODAY} onConfirm={noop} onClose={noop} />
        </Frame>
        <Frame>
          <CalendarPopover
            anchor={NO_ANCHOR}
            anchorRect={ANCHOR_RECT}
            align="start"
            selected={shiftDateKey(TODAY, 3)}
            min={TODAY}
            max={shiftDateKey(TODAY, 365)}
            onConfirm={noop}
            onClose={noop}
          />
        </Frame>
        <Frame>
          <CalendarPopover
            anchor={NO_ANCHOR}
            anchorRect={ANCHOR_RECT}
            selected={TODAY}
            min={historyFloorDateKey(TODAY)}
            max={TODAY}
            busy
            onConfirm={noop}
            onClose={noop}
          />
        </Frame>
      </div>
    ),
  },
} satisfies Cards
