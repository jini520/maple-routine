import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { useLayoutEffect, useRef, useState } from 'react'

import { DifficultyBadge } from '../../../src/components/atoms/DifficultyBadge'
import { BossDifficultyPopover } from '../../../src/components/molecules/BossDifficultyPopover'
import { BossRingPortrait } from '../../../src/components/molecules/BossRingPortrait'
import type { Cards } from '../../card'

const noop = () => undefined
const BOSS_KEY = 'bardrix'

/** 고른 보스 초상을 그린 뒤 그 자리를 재어 열어 둔 난이도 캡슐 */
function OpenPopover() {
  const anchor = useRef<HTMLButtonElement>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  useLayoutEffect(() => {
    setRect(anchor.current?.getBoundingClientRect() ?? null)
  }, [])
  const name = bossShortNameOf(BOSS_KEY, BOSS_KEY)
  return (
    <div className="flex w-[320px] justify-center rounded-[24px] bg-panel p-3">
      <button
        ref={anchor}
        type="button"
        aria-label={`${name} 난이도 변경 · 제거`}
        className="flex flex-col items-center gap-1.5 rounded-[12px] px-[3px] pt-[5px] hover:bg-hover"
      >
        <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.18)]">
          <BossRingPortrait portraitAssetId={bossPortraitAssetIdOf(BOSS_KEY)} label={name} difficulty="extreme" portraitSize={42} badge={false} />
        </span>
        <DifficultyBadge difficulty="extreme" size="sm" />
      </button>
      {rect === null ? null : (
        <BossDifficultyPopover
          anchor={anchor}
          anchorRect={rect}
          bossKey={BOSS_KEY}
          difficulty="extreme"
          onSelect={noop}
          onRemove={noop}
          onClose={noop}
        />
      )}
    </div>
  )
}

export const cards = {
  BossDifficultyPopover: {
    height: 190,
    render: () => <OpenPopover />,
  },
} satisfies Cards
