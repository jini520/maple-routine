'use client'

import { groupBossesByCharacter, moveWithinGroup } from '@maple-routine/core/features/party-appointments/boss-groups'
import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { Plus, X } from 'lucide-react'
import { useState, type CSSProperties } from 'react'

import { BossRingPortrait, bossRingWidth } from '../molecules/BossRingPortrait'
import { GROUP_HEAD_SPACE, OccurrenceGroupHead } from '../molecules/OccurrenceGroup'

/** 파티 스케줄이 `ocid` 로 찾는 캐릭터 */
export interface AppointmentCharacter {
  readonly name: string
  readonly imageUrl: string | null
  readonly worldKey: string | null
}

/** 같은 보스를 다른 캐릭터로 넣을 수 있어 보스 key 만으로는 고리가 안 갈린다 */
function ringKey(boss: PartyAppointmentBoss): string {
  return `${boss.ocid}:${boss.bossKey}`
}

function difficultyOf(value: string): BossDifficulty | null {
  return (BOSS_DIFFICULTIES as readonly string[]).includes(value) ? (value as BossDifficulty) : null
}

const PORTRAIT_SIZE = 32
/** 고리 사이이자 고리 줄 사이 */
const RING_GAP = 6
/** 카드 사이이자 카드 줄 사이 */
const CARD_GAP = 6

/** 고리를 모두 한 줄에 놓는 카드의 폭. 이웃한 두 카드가 모두 반 폭에 들 때만 한 줄에 둘이 선다 */
function cardStyle(bossCount: number): CSSProperties {
  const width = GROUP_HEAD_SPACE + bossCount * bossRingWidth(PORTRAIT_SIZE) + (bossCount - 1) * RING_GAP
  return { flex: `1 1 ${width}px`, minWidth: `calc(50% - ${CARD_GAP / 2}px)` }
}

/**
 * 파티 스케줄 창의 보스 목록. 앱의 `AppointmentBossList` 와 같은 규칙이다. 캐릭터마다 카드 하나를 두고 왼쪽에 얼굴 · 월드 · 이름을, 오른쪽에
 * 그 캐릭터의 보스 고리를 늘어놓는다. 보스 이름은 적지 않는다.
 *
 * 초상을 끌어 같은 카드 안에서 차례를 바꾸고 고리 오른쪽 위의 `✕` 로 뺀다. 캐릭터와 난이도는 보스 추가 단계에서 바꾼다. 상세(읽기)에서는
 * `✕` · 끌기 · 보스 추가 칸이 없다.
 *
 * @example <AppointmentBossList bosses={draft.bosses} characters={characters} onChange={…} onAdd={…} />
 */
export function AppointmentBossList({
  bosses,
  characters,
  readOnly = false,
  onChange,
  onAdd,
}: {
  readonly bosses: readonly PartyAppointmentBoss[]
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  readonly characters: ReadonlyMap<string, AppointmentCharacter>
  readonly readOnly?: boolean
  readonly onChange: (bosses: PartyAppointmentBoss[]) => void
  readonly onAdd: () => void
}) {
  const [dragging, setDragging] = useState<{ ocid: string; from: number } | null>(null)

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-text-muted tabular-nums">보스 {bosses.length}</span>
      <div className="flex flex-wrap" style={{ gap: CARD_GAP }}>
        {groupBossesByCharacter(bosses).map((group) => {
          const character = characters.get(group.ocid)
          return (
            <div
              key={group.ocid}
              role="group"
              aria-label={character?.name}
              className="flex items-center gap-2.5 rounded-2xl bg-field px-2.5 py-2"
              style={cardStyle(group.bosses.length)}
            >
              <OccurrenceGroupHead name={character?.name ?? ''} imageUrl={character?.imageUrl ?? null} worldKey={character?.worldKey ?? null} />
              <div className="flex min-w-0 flex-wrap" style={{ gap: RING_GAP }}>
                {group.bosses.map((boss, index) => {
                  const name = bossShortNameOf(boss.bossKey, boss.bossKey)
                  const ring = (
                    <BossRingPortrait
                      portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
                      label={name}
                      difficulty={difficultyOf(boss.difficulty)}
                      portraitSize={PORTRAIT_SIZE}
                    />
                  )
                  if (readOnly) return <div key={ringKey(boss)}>{ring}</div>
                  const isDragged = dragging?.ocid === group.ocid && dragging.from === index
                  return (
                    <div
                      key={ringKey(boss)}
                      onDragOver={(event) => {
                        // 다른 캐릭터 카드로는 넘어가지 않는다.
                        if (dragging?.ocid === group.ocid) event.preventDefault()
                      }}
                      onDrop={(event) => {
                        event.preventDefault()
                        if (dragging === null || dragging.ocid !== group.ocid || dragging.from === index) return
                        onChange(moveWithinGroup(bosses, group.ocid, dragging.from, index))
                      }}
                      className={`relative ${isDragged ? 'opacity-50' : ''}`}
                    >
                      {/* 초상만 끌린다. `✕` 까지 끌리게 두면 누르려다 끌기가 시작된다. */}
                      <div
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = 'move'
                          setDragging({ ocid: group.ocid, from: index })
                        }}
                        onDragEnd={() => setDragging(null)}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        {ring}
                      </div>
                      <button
                        type="button"
                        aria-label={`${character?.name ?? ''} ${name} 빼기`}
                        onClick={() => onChange(bosses.filter((one) => ringKey(one) !== ringKey(boss)))}
                        className="group absolute -top-[9px] -right-[9px] flex size-7 items-center justify-center"
                      >
                        <span className="flex size-[18px] items-center justify-center rounded-full bg-field">
                          <span className="flex size-3.5 items-center justify-center rounded-full bg-hover text-text-muted group-hover:bg-text-subtle group-hover:text-bg">
                            <X size={10} strokeWidth={3} aria-hidden="true" />
                          </span>
                        </span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {readOnly ? null : (
        <button
          type="button"
          onClick={onAdd}
          className="flex h-[38px] items-center justify-center gap-[5px] rounded-[10px] bg-bg text-xs font-semibold text-accent-ink hover:bg-hover"
        >
          <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
          보스 추가
        </button>
      )}
    </div>
  )
}
