'use client'

import { groupBossesByCharacter, moveWithinGroup } from '@maple-routine/core/features/party-appointments/boss-groups'
import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { bossPortraitIconArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { GripVertical, Plus, X } from 'lucide-react'
import { useState } from 'react'

import { CropImage } from '../atoms/CropImage'
import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { OccurrenceGroupHead } from '../molecules/OccurrenceGroup'

/** 파티 스케줄이 `ocid` 로 찾는 캐릭터 */
export interface AppointmentCharacter {
  readonly name: string
  readonly imageUrl: string | null
  readonly worldKey: string | null
}

/** 같은 보스를 다른 캐릭터로 넣을 수 있어 보스 key 만으로는 줄이 안 갈린다 */
function rowKey(boss: PartyAppointmentBoss): string {
  return `${boss.ocid}:${boss.bossKey}`
}

function difficultyOf(value: string): BossDifficulty | null {
  return (BOSS_DIFFICULTIES as readonly string[]).includes(value) ? (value as BossDifficulty) : null
}

/** 줄 하나의 가운데(초상 · 이름 · 난이도). 손잡이와 `✕` 는 부르는 쪽이 앞뒤에 붙인다 */
function RowBody({ boss }: { readonly boss: PartyAppointmentBoss }) {
  const portrait = bossPortraitAssetIdOf(boss.bossKey)
  const difficulty = difficultyOf(boss.difficulty)
  return (
    <>
      <CropImage {...bossPortraitIconArt(portrait)} size={28} className="shrink-0 rounded-full bg-hover" />
      <span className="min-w-0 truncate text-sm font-bold text-text">{bossShortNameOf(boss.bossKey, boss.bossKey)}</span>
      {difficulty === null ? null : <DifficultyBadge difficulty={difficulty} size="xs" />}
    </>
  )
}

/**
 * 파티 스케줄 창의 보스 목록. 앱의 `AppointmentBossList` 와 같은 규칙이다. 캐릭터마다 카드 하나를 두고 왼쪽에 얼굴 · 월드 · 이름을, 오른쪽에
 * 보스 줄을 쌓는다. 카드는 두 열이고 좁은 폭은 한 열이다. 이웃한 두 카드의 보스 수가 달라도 높이를 맞추지 않는다.
 *
 * 줄은 손잡이 · 초상 · 보스 · 난이도 · `✕` 다. 손잡이를 끌어 같은 카드 안에서 차례를 바꾸고 `✕` 로 뺀다. 캐릭터와 난이도는 보스 추가
 * 단계에서 바꾼다. 상세(읽기)에서는 손잡이 · `✕` · 보스 추가 칸 없이 줄만 선다.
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
  // 손잡이를 누른 줄만 끌린다. 줄 전체를 끌 수 있게 두면 `✕` 를 누르려다 끌기가 시작된다.
  const [armed, setArmed] = useState<string | null>(null)
  const [dragging, setDragging] = useState<{ ocid: string; from: number } | null>(null)

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-text-muted tabular-nums">보스 {bosses.length}</span>
      <div className="grid grid-cols-2 items-start gap-1.5 phone:grid-cols-1">
        {groupBossesByCharacter(bosses).map((group) => {
          const character = characters.get(group.ocid)
          return (
            <div
              key={group.ocid}
              role="group"
              aria-label={character?.name}
              className={`flex min-w-0 items-center rounded-2xl bg-field py-1.5 pr-1.5 pl-2.5 ${readOnly ? 'gap-3' : 'gap-1.5'}`}
            >
              <OccurrenceGroupHead name={character?.name ?? ''} imageUrl={character?.imageUrl ?? null} worldKey={character?.worldKey ?? null} />
              <div className="min-w-0 flex-1">
                {group.bosses.map((boss, index) => {
                  const key = rowKey(boss)
                  if (readOnly) {
                    return (
                      <div key={key} className="flex h-9 items-center gap-1.5">
                        <RowBody boss={boss} />
                      </div>
                    )
                  }
                  const name = `${character?.name ?? ''} ${bossShortNameOf(boss.bossKey, boss.bossKey)}`
                  return (
                    <div
                      key={key}
                      draggable={armed === key}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'move'
                        setDragging({ ocid: group.ocid, from: index })
                      }}
                      onDragOver={(event) => {
                        // 다른 캐릭터 카드로는 넘어가지 않는다.
                        if (dragging?.ocid === group.ocid) event.preventDefault()
                      }}
                      onDrop={(event) => {
                        event.preventDefault()
                        if (dragging === null || dragging.ocid !== group.ocid || dragging.from === index) return
                        onChange(moveWithinGroup(bosses, group.ocid, dragging.from, index))
                      }}
                      onDragEnd={() => {
                        setDragging(null)
                        setArmed(null)
                      }}
                      className={`flex h-9 items-center gap-1.5 rounded-[10px] bg-field ${
                        dragging?.ocid === group.ocid && dragging.from === index ? 'opacity-50' : ''
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        onPointerDown={() => setArmed(key)}
                        onPointerUp={() => setArmed(null)}
                        className="flex h-full cursor-grab items-center text-text-subtle active:cursor-grabbing"
                      >
                        <GripVertical size={16} strokeWidth={2} />
                      </span>
                      <RowBody boss={boss} />
                      <span className="flex-1" />
                      <button
                        type="button"
                        aria-label={`${name} 빼기`}
                        onClick={() => onChange(bosses.filter((one) => rowKey(one) !== key))}
                        className="flex size-6 shrink-0 items-center justify-center rounded-full text-text-subtle hover:bg-hover hover:text-text"
                      >
                        <X size={14} strokeWidth={2} aria-hidden="true" />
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
