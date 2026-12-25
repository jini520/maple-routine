'use client'

import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import type { PartyShares } from '@maple-routine/core/lib/boss/party-shares'
import type { BossDifficulty } from '@maple-routine/core/types'
import { useState } from 'react'

import { CheckBox } from '../atoms/CheckBox'
import { RowArt } from '../atoms/RowArt'
import { DifficultyExpander } from './DifficultyExpander'
import { PartyShareSummary } from './PartyShareSummary'

/**
 * 보스 관리 창의 보스 줄. 앱의 보스 관리 줄과 같은 그림 카드다. 왼쪽에 난이도 고르개 · 이름, 오른쪽에 파티 요약(연필 · 배지) · 체크다.
 *
 * - 수동 모드(`tracked` 를 준 줄)는 줄 전체가 추적을 켜고 끄는 체크다. 켠 줄에만 난이도 고르개와 파티 요약이 선다
 * - 자동 모드는 추적 없이 파티만 정해서 체크가 없고, 줄마다 난이도 고르개 · 파티 요약이 선다
 * - 주간 12개를 다 고른 뒤의 꺼진 주간 줄(`dimmed`)은 흐리다. 막지 않고 누르면 안내한다. 막으면 이유를 알릴 수 없다
 *
 * 고르개를 펼친 동안은 펼친 배지가 이름 자리를 쓰므로 이름과 파티 요약을 감춘다.
 *
 * @example <BossManageRow name="스우" portraitAssetId={id} tracked difficulty="hard" difficulties={…} party={party} onToggle={…} … />
 */
export function BossManageRow({
  name,
  portraitAssetId,
  tracked,
  dimmed = false,
  difficulty,
  difficulties,
  party,
  onToggle,
  onSelectDifficulty,
  onEditParty,
  initialOpen = false,
}: {
  readonly name: string
  readonly portraitAssetId: string | null
  /** 수동 모드의 추적. 주지 않으면 자동 모드 줄이다 */
  readonly tracked?: boolean
  readonly dimmed?: boolean
  /** 고르개 · 파티 요약이 서는 난이도. `null` 이면 둘 다 서지 않는다(수동 모드의 꺼진 줄) */
  readonly difficulty: BossDifficulty | null
  readonly difficulties: readonly BossDifficulty[]
  readonly party: { readonly partySize: number; readonly crystal: PartyShares }
  readonly onToggle?: () => void
  readonly onSelectDifficulty: (difficulty: BossDifficulty) => void
  readonly onEditParty: () => void
  /** 난이도 고르개를 처음부터 펼쳐 두는가. 튜토리얼의 데모 화면이 준다 */
  readonly initialOpen?: boolean
}) {
  const [expanded, setExpanded] = useState(initialOpen)
  const manual = tracked !== undefined
  return (
    <div className="relative h-14 overflow-hidden rounded-xl bg-media-surface">
      <RowArt {...bossPortraitArt(portraitAssetId)} dim={dimmed} />
      {/* 수동 모드는 줄 전체가 추적 토글이다. 내용 뒤에 깔고 고르개 · 파티 요약 밖의 누름이 이 토글로 간다. 고르개를 토글 안에 넣으면 둘이 한 덩어리로 읽힌다. */}
      {manual ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={tracked}
          aria-label={name}
          onClick={onToggle}
          className="absolute inset-0 rounded-xl transition-transform active:scale-[.985]"
        />
      ) : null}
      <div className={`pointer-events-none relative flex h-full items-center gap-2 px-[11px] ${dimmed ? 'opacity-40' : ''}`}>
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {difficulty === null ? null : (
            <span className="pointer-events-auto">
              <DifficultyExpander
                label={name}
                difficulties={difficulties}
                value={difficulty}
                onChange={onSelectDifficulty}
                onOpenChange={setExpanded}
                initialOpen={initialOpen}
              />
            </span>
          )}
          {expanded ? null : <span className="min-w-0 truncate text-sm font-bold text-media-ink text-shadow-[0_1px_3px_rgb(0_0_0/0.9)]">{name}</span>}
        </div>
        {difficulty === null || expanded ? null : (
          <span className="pointer-events-auto">
            <PartyShareSummary label={name} partySize={party.partySize} crystal={party.crystal} onPress={onEditParty} />
          </span>
        )}
        {manual ? <CheckBox checked={tracked} onMedia /> : null}
      </div>
    </div>
  )
}
