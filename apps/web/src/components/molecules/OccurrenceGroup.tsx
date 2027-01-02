import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import type { CSSProperties } from 'react'

import { nameLinesOf } from '../../lib/name-lines'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { BossRingPortrait, bossRingWidth } from './BossRingPortrait'
import { CharacterFace } from './CharacterFace'

/** 칸이 놓이는 열. 칸은 고리를 한 줄에 놓는 데 필요한 열 수만 차지한다 */
export interface GroupColumns {
  readonly width: number
  readonly maxSpan: number
}

/** today 다음 파티 스케줄의 회차 오른쪽 칸(926)을 네 열로 나눈 열 */
export const TODAY_GROUP_COLUMNS: GroupColumns = { width: 227, maxSpan: 4 }
/** 중간 폭 today 다음 파티 스케줄의 열. 회차 칸이 판 폭을 다 써서 폭 820 의 판 안(734)에 셋, 폭 600 의 판 안(514)에 둘이 든다 */
export const MID_TODAY_GROUP_COLUMNS: GroupColumns = { width: 240, maxSpan: 3 }
/** 파티 스케줄 목록의 회차 카드 안쪽 폭(1162)을 네 열로 나눈 열 */
export const LIST_GROUP_COLUMNS: GroupColumns = { width: 286, maxSpan: 4 }
/** 열 사이이자 줄 사이 */
export const GROUP_COLUMN_GAP = 6

const PADDING_X = 10
const HEAD_WIDTH = 55
const HEAD_GAP = 10
const RING_GAP = 4
/** 칸에서 고리 말고 머리와 여백이 차지하는 폭. 스케줄 창의 보스 목록 카드도 같은 머리와 여백이다 */
export const GROUP_HEAD_SPACE = PADDING_X + HEAD_WIDTH + HEAD_GAP + PADDING_X

/**
 * 고리를 모두 한 줄에 놓는 칸의 폭. 보스 하나면 137 이라 보드 카드 안 폭(280)의 반에 든다.
 *
 * @example occurrenceGroupMinWidth(1) // 137
 */
export function occurrenceGroupMinWidth(bossCount: number): number {
  const rings = bossCount * bossRingWidth(40) + Math.max(bossCount - 1, 0) * RING_GAP
  return GROUP_HEAD_SPACE + rings
}

/**
 * 칸이 차지할 열 수. 고리를 모두 한 줄에 놓을 폭을 열 폭으로 나눠 올린 값이고 열 수 상한을 넘지 않는다. 넘치는 고리는 다음 줄로 간다.
 *
 * @example occurrenceGroupSpan(3) // 2
 */
export function occurrenceGroupSpan(bossCount: number, columns: GroupColumns = TODAY_GROUP_COLUMNS): number {
  const span = Math.ceil((occurrenceGroupMinWidth(bossCount) + GROUP_COLUMN_GAP) / (columns.width + GROUP_COLUMN_GAP))
  return Math.min(columns.maxSpan, Math.max(1, span))
}

/** 열 수만큼의 칸 폭. 사이 간격까지 넣어 아래 줄의 칸과 열이 맞는다 */
export function occurrenceGroupWidth(span: number, columns: GroupColumns = TODAY_GROUP_COLUMNS): number {
  return span * columns.width + (span - 1) * GROUP_COLUMN_GAP
}

/**
 * 칸의 폭 규칙. 열에 맞추거나(`GroupColumns`), 보드 카드처럼 이웃한 두 칸이 모두 반 폭에 들 때만 한 줄에 둘을 놓는다(`pair`).
 * `pair` 는 칸이 반 폭과 한 줄 사이에서 늘어나, 혼자 남은 칸이나 보스가 둘 이상인 칸은 한 줄을 다 쓴다.
 */
export type OccurrenceGroupFit = GroupColumns | 'pair'

function fitStyle(fit: OccurrenceGroupFit, bossCount: number): CSSProperties {
  if (fit === 'pair') {
    return { flex: `1 1 ${occurrenceGroupMinWidth(bossCount)}px`, minWidth: `calc(50% - ${GROUP_COLUMN_GAP / 2}px)` }
  }
  return { width: occurrenceGroupWidth(occurrenceGroupSpan(bossCount, fit), fit) }
}

function difficultyOf(value: string): BossDifficulty | null {
  return (BOSS_DIFFICULTIES as readonly string[]).includes(value) ? (value as BossDifficulty) : null
}

/**
 * 캐릭터 카드의 왼쪽 머리. 얼굴 아래에 월드 엠블럼과 이름(두 줄까지)을 둔다. 스케줄 창의 보스 목록 카드가 함께 쓴다.
 *
 * @example <OccurrenceGroupHead name={group.name} imageUrl={group.imageUrl} worldKey={group.worldKey} />
 */
export function OccurrenceGroupHead({
  name,
  imageUrl,
  worldKey,
}: {
  readonly name: string
  readonly imageUrl: string | null
  readonly worldKey: string | null
}) {
  const lines = nameLinesOf(name)
  return (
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
  )
}

/**
 * 회차의 캐릭터 칸 하나. 왼쪽 머리는 얼굴 · 월드 엠블럼 · 이름(두 줄까지), 오른쪽은 그 캐릭터가 갈 보스의 난이도 고리다. 파티 스케줄의 회차
 * 카드와 today 의 다음 파티 스케줄이 같은 칸을 쓰고, 폭 규칙(`fit`)만 쓰는 곳마다 갈린다.
 *
 * @example <OccurrenceGroup name={group.name} imageUrl={group.imageUrl} worldKey={group.worldKey} bosses={group.bosses} />
 */
export function OccurrenceGroup({
  name,
  imageUrl,
  worldKey,
  bosses,
  fit = TODAY_GROUP_COLUMNS,
}: {
  readonly name: string
  readonly imageUrl: string | null
  readonly worldKey: string | null
  readonly bosses: readonly PartyAppointmentBoss[]
  readonly fit?: OccurrenceGroupFit
}) {
  return (
    <div
      className="flex items-center gap-2.5 rounded-2xl bg-field px-2.5 py-2"
      style={fitStyle(fit, bosses.length)}
    >
      <OccurrenceGroupHead name={name} imageUrl={imageUrl} worldKey={worldKey} />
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
