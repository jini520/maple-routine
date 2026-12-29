'use client'

import { partyBossNames, partyTimeLabel, type PartyRow } from '@maple-routine/core/features/party-appointments/parties'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { Party } from '@maple-routine/core/types/party'
import { Plus } from 'lucide-react'
import Link from 'next/link'

import { BossRingPortrait } from './BossRingPortrait'

const ROW_CLASS = 'flex min-w-0 shrink-0 items-center gap-2.5 rounded-[10px] bg-field px-2.5 py-2 text-left hover:bg-hover'

/** 줄 오른쪽 끝. 정한 시간은 색 칸, 시간 미정은 누를 것을 적은 글자다 */
function TimePill({ occurrence }: { readonly occurrence: PartyRow['occurrence'] }) {
  if (occurrence === null) {
    return (
      <span className="flex h-[26px] shrink-0 items-center gap-0.5 pr-[3px] pl-1.5 text-xs font-bold text-accent-ink">
        <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
        시간 정하기
      </span>
    )
  }
  return (
    <span className="flex h-[26px] shrink-0 items-center rounded-full bg-accent-soft px-2.5 text-xs font-bold text-accent-ink tabular-nums">
      {partyTimeLabel(occurrence)}
    </span>
  )
}

/**
 * 파티 한 줄. 첫 보스의 고리 · 보스 이름 · 캐릭터 이름이고, 오른쪽 끝이 `＋ 시간 정하기` 또는 정한 시간이다. 파티 시간 정하기 창과 today 의
 * 다음 파티 스케줄이 함께 쓴다. 두 곳의 같은 줄이 다른 크기로 서지 않게 한다.
 *
 * `href` 를 주면 그 페이지로 가는 링크이고, 없으면 단추다.
 *
 * @example <PartyTimeRow party={party} characterNames={names} occurrence={occurrence} onClick={open} />
 */
export function PartyTimeRow({
  party,
  characterNames,
  occurrence,
  href,
  onClick,
}: {
  readonly party: Party
  readonly characterNames: string
  readonly occurrence: PartyRow['occurrence']
  readonly href?: string
  readonly onClick: () => void
}) {
  const first = party.bosses[0]!
  const bosses = partyBossNames(party)
  const body = (
    <>
      <BossRingPortrait portraitAssetId={bossPortraitAssetIdOf(first.bossKey)} label={bosses} difficulty={first.difficulty as BossDifficulty} />
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="truncate text-sm font-bold text-text">{bosses}</span>
        <span className="truncate text-xs text-text-muted">{characterNames}</span>
      </span>
      <TimePill occurrence={occurrence} />
    </>
  )
  if (href !== undefined) {
    return (
      <Link href={href} onClick={onClick} data-party-time-row="" className={ROW_CLASS}>
        {body}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} data-party-time-row="" className={ROW_CLASS}>
      {body}
    </button>
  )
}
