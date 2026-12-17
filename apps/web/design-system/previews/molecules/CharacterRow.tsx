import { summarizeAccount } from '@maple-routine/core/features/character-manage/derivations'
import { ChevronDown, GripVertical, Plus, Star, X } from 'lucide-react'

import { AccountRow, CharacterRow } from '../../../src/components/molecules/CharacterRow'
import type { Cards } from '../../card'
import { ADELE, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, JINGYEOK_CANNON, KANG_EUNHO, TAYO, type DemoCharacter } from '../../demo'

const ROW_CLASS = 'flex w-full items-center gap-2 rounded-[10px] bg-panel py-1 pr-1 pl-2'

function SelectedRow({ character, representative }: { readonly character: DemoCharacter; readonly representative: boolean }) {
  return (
    <div className={ROW_CLASS}>
      <CharacterRow
        name={character.name}
        level={character.level}
        jobClass={character.jobClass}
        worldKey={character.worldKey}
        imageUrl={character.imageUrl}
        leading={
          <span aria-hidden="true" className="shrink-0 px-0.5 py-2 text-text-subtle">
            <GripVertical size={18} strokeWidth={2} />
          </span>
        }
        trailing={
          <span className="flex shrink-0 items-center">
            <span className={`flex h-11 w-10 items-center justify-center ${representative ? '' : 'opacity-40'}`}>
              <Star size={20} strokeWidth={1.5} className={representative ? 'fill-accent-ink text-accent-ink' : 'text-text-muted'} aria-hidden="true" />
            </span>
            <span className="flex h-11 w-10 items-center justify-center text-text-muted">
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
          </span>
        }
      />
    </div>
  )
}

function accountOf(accountId: string) {
  return summarizeAccount({ accountId, characters: DEMO_CHARACTERS.filter((character) => character.mapleId === accountId) })
}

function portraitOf(ocid: string): string | null {
  return DEMO_CHARACTERS.find((character) => character.ocid === ocid)?.imageUrl ?? null
}

export const cards = {
  CharacterRow: {
    height: 290,
    render: () => (
      <div className="flex w-[360px] flex-col gap-1.5 rounded-[14px] bg-field px-3 pt-3 pb-2">
        <SelectedRow character={ADELE} representative />
        <SelectedRow character={KANG_EUNHO} representative={false} />
        <div className={ROW_CLASS}>
          <CharacterRow
            name={JINGYEOK_CANNON.name}
            level={JINGYEOK_CANNON.level}
            jobClass={JINGYEOK_CANNON.jobClass}
            worldKey={JINGYEOK_CANNON.worldKey}
            imageUrl={JINGYEOK_CANNON.imageUrl}
            trailing={<Plus size={20} strokeWidth={2} className="mx-1 shrink-0 text-text-muted" aria-hidden="true" />}
          />
        </div>
        <div className={ROW_CLASS}>
          <CharacterRow name={TAYO.name} level={TAYO.level} jobClass={TAYO.jobClass} worldKey={TAYO.worldKey} imageUrl={TAYO.imageUrl} unavailable />
        </div>
      </div>
    ),
  },
  AccountRow: {
    height: 190,
    render: () => (
      <div className="flex w-[360px] flex-col gap-2">
        {[DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID].map((accountId, index) => {
          const summary = accountOf(accountId)
          if (summary === null) return null
          return (
            <div key={accountId} className={`flex w-full items-center rounded-[10px] ${index === 0 ? 'bg-panel px-3 py-2.5' : 'bg-accent-soft px-2.5 py-2'}`}>
              <AccountRow
                summary={summary}
                portraitUrl={portraitOf(summary.representative.ocid)}
                trailing={index === 0 ? <ChevronDown size={16} strokeWidth={2} className="shrink-0 text-text-muted" aria-hidden="true" /> : undefined}
              />
            </div>
          )
        })}
      </div>
    ),
  },
} satisfies Cards
