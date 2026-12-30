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
import { WorldEmblem } from '../atoms/WorldEmblem'
import { CharacterFace } from '../molecules/CharacterFace'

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
      <CropImage {...bossPortraitIconArt(portrait)} size={24} className="shrink-0 rounded-full bg-hover" />
      <span className="min-w-0 truncate text-sm font-bold text-text">{bossShortNameOf(boss.bossKey, boss.bossKey)}</span>
      {difficulty === null ? null : <DifficultyBadge difficulty={difficulty} size="xs" />}
    </>
  )
}

/** 캐릭터 묶음 머리. 얼굴 · 월드 · 이름 · 보스 수 */
function GroupHead({ character, count }: { readonly character: AppointmentCharacter | undefined; readonly count: number }) {
  const name = character?.name ?? ''
  return (
    <div className="flex items-center gap-[5px]">
      <CharacterFace imageUrl={character?.imageUrl ?? null} name={name} size={32} overFrame mirrored />
      <span className="flex min-w-0 items-center gap-[3px]">
        <WorldEmblem worldKey={character?.worldKey ?? null} height={15} width={14} />
        <span className="truncate text-xs font-bold text-text">{name}</span>
      </span>
      <span className="text-xs font-bold text-text-muted tabular-nums">{count}</span>
    </div>
  )
}

/**
 * 파티 스케줄 창의 보스 목록. 앱의 `AppointmentBossList` 와 같은 규칙이다. 보스를 캐릭터별로 묶어 묶음마다 머리 아래에 줄을 쌓고, 묶음은
 * 두 열(324)로 놓는다. 중간 폭은 줄어든 창에서도 두 열이고, 좁은 폭은 한 열이다.
 *
 * 줄은 손잡이 · 초상 · 보스 · 난이도 · `✕` 다. 손잡이를 끌어 같은 묶음 안에서 차례를 바꾸고 `✕` 로 뺀다. 캐릭터와 난이도는 보스 추가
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
      <div className="flex flex-wrap gap-x-[13px] gap-y-2.5">
        {groupBossesByCharacter(bosses).map((group) => (
          <div key={group.ocid} className="flex w-[324px] flex-col gap-[5px] phone:w-full mid:w-[calc(50%-7px)]">
            <GroupHead character={characters.get(group.ocid)} count={group.bosses.length} />
            {group.bosses.map((boss, index) => {
              const key = rowKey(boss)
              if (readOnly) {
                return (
                  <div key={key} className="flex h-[38px] items-center gap-1.5 rounded-[10px] bg-field pr-2 pl-2.5">
                    <RowBody boss={boss} />
                  </div>
                )
              }
              const name = `${characters.get(boss.ocid)?.name ?? ''} ${bossShortNameOf(boss.bossKey, boss.bossKey)}`
              return (
                <div
                  key={key}
                  draggable={armed === key}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move'
                    setDragging({ ocid: group.ocid, from: index })
                  }}
                  onDragOver={(event) => {
                    // 다른 캐릭터 묶음으로는 넘어가지 않는다.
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
                  className={`flex h-[38px] items-center gap-1.5 rounded-[10px] bg-field pr-2 pl-[3px] ${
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
                    className="flex size-6 items-center justify-center rounded-full text-text-subtle hover:bg-hover hover:text-text"
                  >
                    <X size={14} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              )
            })}
          </div>
        ))}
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
