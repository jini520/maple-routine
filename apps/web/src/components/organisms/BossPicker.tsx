'use client'

import { groupBossesByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { bossPortraitIconArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { useDemoSize } from '../../lib/demo-stage'
import { BottomDock } from '../atoms/BottomDock'
import { Button } from '../atoms/Button'
import { CropImage } from '../atoms/CropImage'
import { DoneShade } from '../atoms/DoneShade'
import { Switch } from '../atoms/Switch'
import { BossDifficultyPopover } from '../molecules/BossDifficultyPopover'
import { BossRing, BossRingPortrait, PORTRAIT_INSET } from '../molecules/BossRingPortrait'
import { CharacterFace } from '../molecules/CharacterFace'
import type { AppointmentCharacter } from './AppointmentBossList'

/** 타일 묶음 하나. `onlyWithAll` 이면 `모든 보스` 토글을 켰을 때만 선다 */
export interface BossPickerTileGroup {
  readonly key: string
  readonly label: string
  readonly tiles: readonly PickerTile[]
  readonly onlyWithAll?: boolean
}

function difficultyOf(value: string): BossDifficulty | null {
  return (BOSS_DIFFICULTIES as readonly string[]).includes(value) ? (value as BossDifficulty) : null
}

/** 타일 초상의 한 변 */
const TILE_PORTRAIT = 48

/**
 * 보스 타일 하나. 고른 타일은 어둡게 덮은 초상에 흰 체크를 놓고 고른 난이도의 고리를 두르며, 이름이 굵다. 이미 다른 스케줄에 든 보스는 초상
 * 위에 `등록됨` 을 붙인다. 고를 수 없는 타일은 35% 로 흐리고 누를 수 없다
 */
function Tile({
  tile,
  selectedDifficulty,
  locked,
  registered,
  fifth,
  onClick,
}: {
  readonly tile: PickerTile
  /** 고른 난이도. `null` 이면 고르지 않은 타일이다 */
  readonly selectedDifficulty: BossDifficulty | null
  readonly locked: boolean
  readonly registered: boolean
  /** 한 줄에 다섯을 놓는 폭 */
  readonly fifth: boolean
  readonly onClick: () => void
}) {
  const portrait = bossPortraitAssetIdOf(tile.bossKey)
  const name = bossShortNameOf(tile.bossKey, tile.bossKey)
  const selected = selectedDifficulty !== null
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={registered ? `${name}, 등록됨` : name}
      disabled={locked}
      onClick={onClick}
      className={`group flex flex-col items-center gap-[5px] rounded-[14px] pt-1.5 pb-2.5 disabled:opacity-35 ${fifth ? 'w-1/5' : 'w-[88px]'}`}
    >
      <span className="relative size-12">
        {/* 폭 352 아래의 페이지에서는 타일이 고리(59)보다 좁아 고른 초상과 고리를 함께 줄인다. 폭 320 에서 이웃한 고리 사이가 2 남는 값이다 */}
        <span className={`relative block ${selected && fifth ? 'max-[351px]:scale-[0.86]' : ''}`}>
          <span className="relative block overflow-hidden rounded-full transition-transform group-enabled:group-hover:scale-105">
            <CropImage {...bossPortraitIconArt(portrait)} size={TILE_PORTRAIT} className="bg-hover" />
            {selected ? <DoneShade checkSize={22} /> : null}
          </span>
          {selected ? (
            <span className="absolute" style={{ left: -PORTRAIT_INSET, top: -PORTRAIT_INSET }}>
              <BossRing difficulty={selectedDifficulty} portraitSize={TILE_PORTRAIT} />
            </span>
          ) : null}
        </span>
        {registered ? (
          <span className="absolute -top-2 left-1.5 rounded-full border-2 border-field">
            <span className="block rounded-full bg-secondary px-1.5 py-0.5 text-chip-xs font-bold whitespace-nowrap text-on-secondary">
              등록됨
            </span>
          </span>
        ) : null}
      </span>
      <span className={`text-xs whitespace-nowrap ${selected ? 'font-bold text-text' : 'text-text-muted'}`}>{name}</span>
    </button>
  )
}

/**
 * 보스 고르기의 본문. 앱의 `BossPickerBody` 와 같다. 첫 줄은 캐릭터 자리와 `모든 보스` 토글, 그 아래 묶음마다 `field` 카드에 타일을
 * 놓는다. 고른 타일은 다시 누르면 빠진다. 좁은 폭의 페이지(`page`)는 앱처럼 한 줄에 다섯이다.
 *
 * @example <BossPickerBody character={<PickerCharacterSelect … />} groups={groups} selectedDifficulty={…} isRegistered={…} onPressTile={…} />
 * @example <BossPickerBody character={<CharacterPill … />} groups={groups} selectedDifficulty={…} isLocked={…} onPressTile={…} />
 */
export function BossPickerBody({
  character,
  groups,
  selectedDifficulty,
  isLocked = () => false,
  isRegistered = () => false,
  page = false,
  onPressTile,
}: {
  /** 첫 줄 왼쪽. 파티 스케줄은 캐릭터 드롭다운이다 */
  readonly character: ReactNode
  readonly groups: readonly BossPickerTileGroup[]
  /** 그 타일에서 고른 난이도. 고르지 않았으면 `null` */
  readonly selectedDifficulty: (tile: PickerTile) => BossDifficulty | null
  /** 고를 수 없는 타일. 계산기에서 12개를 다 고른 뒤의 나머지다 */
  readonly isLocked?: (tile: PickerTile) => boolean
  /** 초상 위에 `등록됨` 을 붙일 타일. 알리기만 하고 고르기는 막지 않는다 */
  readonly isRegistered?: (tile: PickerTile) => boolean
  /** 창이 아니라 좁은 폭의 페이지에 선다 */
  readonly page?: boolean
  readonly onPressTile: (tile: PickerTile) => void
}) {
  const [showAll, setShowAll] = useState(false)
  return (
    <>
      <div className="flex items-center gap-[13px]">
        {character}
        <button
          type="button"
          role="switch"
          aria-checked={showAll}
          onClick={() => setShowAll((on) => !on)}
          className="flex shrink-0 items-center gap-1.5 text-xs text-text-muted"
        >
          모든 보스
          <Switch on={showAll} />
        </button>
      </div>
      {groups
        .filter((group) => group.tiles.length > 0 && (group.onlyWithAll !== true || showAll))
        .map((group) => (
          <section key={group.key} aria-label={group.label} className="flex flex-col rounded-[22px] bg-field px-2.5 pt-[11px] pb-[3px]">
            <h3 className="pb-2 pl-[5px] text-xs font-bold text-text">{group.label}</h3>
            <div className="flex flex-wrap">
              {group.tiles.map((tile) => (
                <Tile
                  key={tile.bossKey}
                  tile={tile}
                  selectedDifficulty={selectedDifficulty(tile)}
                  locked={isLocked(tile)}
                  registered={isRegistered(tile)}
                  fifth={page}
                  onClick={() => onPressTile(tile)}
                />
              ))}
            </div>
          </section>
        ))}
    </>
  )
}

/** 선택 줄의 보스 하나. 누르면 난이도 캡슐이 뜬다 */
function PickedBoss({
  boss,
  opened = false,
  onClick,
}: {
  readonly boss: PartyAppointmentBoss
  readonly opened?: boolean
  readonly onClick: (anchor: HTMLButtonElement) => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const demoSize = useDemoSize()
  useLayoutEffect(() => {
    if (opened && ref.current !== null) onClick(ref.current)
    // `onClick` 은 렌더마다 새로 와서 넣지 않는다. 열 때와 데모 화면의 크기가 바뀔 때만 잰다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, demoSize])
  const difficulty = difficultyOf(boss.difficulty)
  const name = bossShortNameOf(boss.bossKey, boss.bossKey)
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${name} 난이도 변경 · 제거`}
      onClick={() => {
        if (ref.current !== null) onClick(ref.current)
      }}
      className="rounded-[12px] px-[3px] py-[5px] hover:bg-hover"
    >
      <BossRingPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={name} difficulty={difficulty} portraitSize={42} />
    </button>
  )
}

/** 캐릭터 묶음 없이 고른 보스만 늘어놓을 때 넘기는 빈 캐릭터 표 */
const NO_CHARACTERS: ReadonlyMap<string, AppointmentCharacter> = new Map()

/**
 * 보스 고르기 바닥의 선택 줄. 앱의 `BossPickerTray` 와 같다. 고른 보스를 캐릭터 묶음으로 보이고, 초상을 누르면 난이도 변경 · 제거 캡슐이
 * 뜬다. 맨 아래가 `n개 추가` 다. 캐릭터가 하나뿐인 계산기는 묶음 없이(`grouped` 를 끄고) 초상만 늘어놓고 배지 · 버튼 글자를 바꿔 준다.
 * 좁은 폭의 페이지(`page`)에서는 화면 아래에 붙는다.
 *
 * @example <BossPickerTray picked={picked} characters={characters} onChange={setPicked} onConfirm={confirm} />
 * @example <BossPickerTray picked={trayPicked} grouped={false} countLabel="3 / 12" confirmLabel="적용" onChange={change} onConfirm={apply} />
 */
export function BossPickerTray({
  picked,
  characters = NO_CHARACTERS,
  grouped = true,
  countLabel = `${picked.length}개 선택됨`,
  confirmLabel = `${picked.length}개 추가`,
  page = false,
  opened = false,
  onChange,
  onConfirm,
}: {
  readonly picked: readonly PartyAppointmentBoss[]
  /** 묶음 머리의 얼굴 · 이름. `grouped` 를 끄면 쓰지 않는다 */
  readonly characters?: ReadonlyMap<string, AppointmentCharacter>
  readonly grouped?: boolean
  readonly countLabel?: string
  readonly confirmLabel?: string
  /** 창이 아니라 좁은 폭의 페이지에 선다 */
  readonly page?: boolean
  /** 첫 보스의 난이도 캡슐을 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly opened?: boolean
  readonly onChange: (picked: PartyAppointmentBoss[]) => void
  readonly onConfirm: () => void
}) {
  const [editing, setEditing] = useState<{ index: number; anchor: HTMLButtonElement; rect: DOMRect } | null>(null)
  const editingBoss = editing === null ? undefined : picked[editing.index]
  // 팝오버는 바깥 누르기를 가를 앵커를 ref 로 받는다. 누른 초상이 바뀔 때마다 새로 만든다.
  const anchorRef = useMemo(() => ({ current: editing?.anchor ?? null }), [editing])
  const edit = (boss: PartyAppointmentBoss, anchor: HTMLButtonElement) =>
    setEditing({
      index: picked.findIndex((one) => one.ocid === boss.ocid && one.bossKey === boss.bossKey),
      anchor,
      rect: anchor.getBoundingClientRect(),
    })

  const content = (
    <>
      <div className="flex items-center">
        <span className="rounded-full bg-accent-soft px-2 py-[3px] text-chip-sm font-semibold text-accent-ink tabular-nums">{countLabel}</span>
        <span className="flex-1" />
        <span className="text-xs text-text-muted">초상화를 눌러 난이도 변경 · 제거</span>
      </div>
      {picked.length === 0 ? (
        <p className="py-4 text-center text-sm text-text-muted">보스를 선택해주세요</p>
      ) : grouped ? (
        <div className="flex max-h-[200px] flex-wrap gap-2.5 overflow-y-auto pt-[3px]">
          {groupBossesByCharacter(picked).map((group) => {
            const character = characters.get(group.ocid)
            return (
              <div key={group.ocid} className="flex items-center gap-2.5 rounded-[18px] bg-field py-2.5 pr-[13px] pl-[11px]">
                <span className="flex flex-col items-center gap-0.5 pr-2">
                  <CharacterFace imageUrl={character?.imageUrl ?? null} name={character?.name ?? ''} size={32} overFrame mirrored />
                  <span className="text-11 whitespace-nowrap text-text-subtle">{character?.name ?? ''}</span>
                </span>
                {group.bosses.map((boss) => (
                  <PickedBoss key={boss.bossKey} boss={boss} opened={opened && boss === picked[0]} onClick={(anchor) => edit(boss, anchor)} />
                ))}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="flex max-h-[200px] flex-wrap gap-2.5 overflow-y-auto px-4 pt-3 pb-5">
          {picked.map((boss) => (
            <PickedBoss key={`${boss.ocid}-${boss.bossKey}`} boss={boss} onClick={(anchor) => edit(boss, anchor)} />
          ))}
        </div>
      )}
      <Button variant="primary" disabled={picked.length === 0} onClick={onConfirm} className={page ? 'h-[52px] w-full' : 'w-full'}>
        {confirmLabel}
      </Button>
      {editing === null || editingBoss === undefined ? null : (
        <BossDifficultyPopover
          anchor={anchorRef}
          anchorRect={editing.rect}
          bossKey={editingBoss.bossKey}
          difficulty={editingBoss.difficulty}
          onSelect={(difficulty) => {
            onChange(picked.map((boss, at) => (at === editing.index ? { ...boss, difficulty } : boss)))
            setEditing(null)
          }}
          onRemove={() => {
            onChange(picked.filter((_, at) => at !== editing.index))
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
  if (page) return <BottomDock className="gap-2.5 bg-panel">{content}</BottomDock>
  return (
    <div className="flex shrink-0 flex-col gap-2.5 bg-panel px-[22px] pt-[13px] pb-[22px] shadow-[0_-6px_16px_rgba(0,0,0,0.08)]">{content}</div>
  )
}
