'use client'

import type { PickerCharacter } from '@maple-routine/core/features/party-appointments/picker-source'
import { ChevronDown } from 'lucide-react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { AnchoredPopover } from './AnchoredPopover'
import { CharacterFace } from './CharacterFace'

/**
 * 보스 추가 단계 첫 줄의 캐릭터 드롭다운. 앱의 `PickerCharacterSelect` 와 같다. 파티 스케줄은 여러 캐릭터의 보스를 한 번에 고르므로 단계
 * 안에서 캐릭터를 바꾼다. 목록 줄은 얼굴 · 월드 · 이름 · 레벨이고 오른쪽에 스케줄러에 등록한 보스 수다.
 *
 * @example <PickerCharacterSelect characters={source.characters} ocid={ocid} onSelect={setOcid} />
 */
export function PickerCharacterSelect({
  characters,
  ocid,
  onSelect,
}: {
  readonly characters: readonly PickerCharacter[]
  readonly ocid: string
  readonly onSelect: (ocid: string) => void
}) {
  const { ref: menuRef, rect: menuRect, toggle: toggleMenu, close: closeMenu } = usePopoverAnchor<HTMLButtonElement>()
  const current = characters.find((character) => character.ocid === ocid)
  return (
    <>
      <button
        ref={menuRef}
        type="button"
        aria-label="캐릭터 고르기"
        aria-expanded={menuRect !== null}
        onClick={toggleMenu}
        className="flex h-[39px] min-w-0 flex-1 items-center gap-2 rounded-[12px] bg-field pr-[11px] pl-2.5 hover:bg-hover"
      >
        <CharacterFace imageUrl={current?.imageUrl ?? null} name={current?.name ?? ''} size={32} overFrame mirrored />
        <span className="flex min-w-0 items-center gap-[3px]">
          <WorldEmblem worldKey={current?.worldKey ?? null} height={15} width={14} />
          <span className="truncate text-xs font-bold text-text">{current?.name ?? ''}</span>
        </span>
        <span className="flex-1" />
        <ChevronDown
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className={`text-text transition-transform ${menuRect !== null ? 'rotate-180' : ''}`}
        />
      </button>
      {menuRect === null ? null : (
        <AnchoredPopover
          anchor={menuRef}
          anchorRect={menuRect}
          align="start"
          caret={false}
          label="캐릭터"
          onClose={closeMenu}
          className="rounded-[16px] p-1.5"
        >
          <div role="listbox" aria-label="캐릭터" className="flex max-h-[360px] flex-col gap-0.5 overflow-y-auto" style={{ width: menuRect.width - 12 }}>
            {characters.map((character) => {
              const selected = character.ocid === ocid
              return (
                <button
                  key={character.ocid}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelect(character.ocid)
                    closeMenu()
                  }}
                  className={`flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left hover:bg-hover ${selected ? 'bg-field' : ''}`}
                >
                  <CharacterFace imageUrl={character.imageUrl} name={character.name} size={32} overFrame mirrored />
                  <WorldEmblem worldKey={character.worldKey} height={15} width={14} />
                  <span className={`truncate text-sm font-bold ${selected ? 'text-accent-ink' : 'text-text'}`}>{character.name}</span>
                  {character.level === null ? null : <span className="text-xs text-text-muted tabular-nums">Lv.{character.level}</span>}
                  <span className="ml-auto text-xs text-text-muted tabular-nums">보스 {character.registeredCount}</span>
                </button>
              )
            })}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}
