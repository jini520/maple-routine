import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import { nameLinesOf } from '../../lib/name-lines'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { BossRingPortrait, bossRingWidth } from './BossRingPortrait'
import { CharacterFace } from './CharacterFace'

/** 칸을 놓는 열의 폭과 열 사이. 회차 오른쪽 자리(926)를 네 열로 나눈다 */
export const GROUP_COLUMN_WIDTH = 227
export const GROUP_COLUMN_GAP = 6
const MAX_SPAN = 4

const PADDING_X = 10
const HEAD_WIDTH = 55
const HEAD_GAP = 10
const RING_GAP = 4

/**
 * 칸이 차지할 열 수. 고리를 모두 한 줄에 놓을 폭을 열 폭(227)으로 나눠 올린 값이고 네 열을 넘지 않는다. 넘치는 고리는 다음 줄로 간다.
 *
 * @example occurrenceGroupSpan(3) // 2
 */
export function occurrenceGroupSpan(bossCount: number): number {
  const rings = bossCount * bossRingWidth(40) + Math.max(bossCount - 1, 0) * RING_GAP
  const minWidth = PADDING_X + HEAD_WIDTH + HEAD_GAP + rings + PADDING_X
  const span = Math.ceil((minWidth + GROUP_COLUMN_GAP) / (GROUP_COLUMN_WIDTH + GROUP_COLUMN_GAP))
  return Math.min(MAX_SPAN, Math.max(1, span))
}

/** 열 수만큼의 칸 폭. 사이 간격까지 넣어 아래 줄의 칸과 열이 맞는다 */
export function occurrenceGroupWidth(span: number): number {
  return span * GROUP_COLUMN_WIDTH + (span - 1) * GROUP_COLUMN_GAP
}

function difficultyOf(value: string): BossDifficulty | null {
  return (BOSS_DIFFICULTIES as readonly string[]).includes(value) ? (value as BossDifficulty) : null
}

/**
 * 회차의 캐릭터 칸 하나. 왼쪽 머리는 얼굴 · 월드 엠블럼 · 이름(두 줄까지), 오른쪽은 그 캐릭터가 갈 보스의 난이도 고리다. 파티 스케줄의 회차
 * 카드와 today 의 다음 파티 스케줄이 같은 칸을 쓴다.
 *
 * @example <OccurrenceGroup name={group.name} imageUrl={group.imageUrl} worldKey={group.worldKey} bosses={group.bosses} />
 */
export function OccurrenceGroup({
  name,
  imageUrl,
  worldKey,
  bosses,
}: {
  readonly name: string
  readonly imageUrl: string | null
  readonly worldKey: string | null
  readonly bosses: readonly PartyAppointmentBoss[]
}) {
  const lines = nameLinesOf(name)
  return (
    <div
      className="flex items-center gap-2.5 rounded-2xl bg-field px-2.5 py-2"
      style={{ width: occurrenceGroupWidth(occurrenceGroupSpan(bosses.length)) }}
    >
      <div className="flex shrink-0 flex-col items-center gap-0.5" style={{ width: HEAD_WIDTH }}>
        <CharacterFace imageUrl={imageUrl} name={name} size={32} overFrame mirrored />
        <div className="flex w-full items-center gap-1">
          <WorldEmblem worldKey={worldKey} height={15} width={14} />
          <span className="flex min-w-0 flex-1 flex-col text-center text-10 font-semibold text-text">
            {lines.map((line) => (
              <span key={line} className={`truncate ${lines.length > 1 ? 'leading-[11px]' : ''}`}>
                {line}
              </span>
            ))}
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1">
        {bosses.map((boss) => (
          <BossRingPortrait
            key={`${boss.bossKey}:${boss.difficulty}`}
            portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
            label={bossShortNameOf(boss.bossKey, boss.bossKey)}
            difficulty={difficultyOf(boss.difficulty)}
          />
        ))}
      </div>
    </div>
  )
}
