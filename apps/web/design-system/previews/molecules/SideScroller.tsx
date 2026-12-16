import { CharacterFace } from '../../../src/components/molecules/CharacterFace'
import { SideScroller } from '../../../src/components/molecules/SideScroller'
import type { Cards } from '../../card'
import { DEMO_CHARACTERS } from '../../demo'

/** today 남은 스케줄 세로 열의 폭 하나와 사이 */
const COLUMN = 185
const GAP = 10

export const cards = {
  SideScroller: {
    height: 150,
    width: 860,
    render: () => (
      <div className="px-16 py-6">
        <SideScroller labels={{ prev: '이전 캐릭터', next: '다음 캐릭터' }} arrowOffset={28} stepOf={() => COLUMN + GAP} className="flex items-stretch gap-2.5">
          {DEMO_CHARACTERS.map((character) => (
            <div key={character.ocid} style={{ width: COLUMN }} className="flex h-20 shrink-0 items-start gap-[5px] rounded-2xl bg-field px-2.5 pt-2.5">
              <CharacterFace imageUrl={character.imageUrl} name={character.name} size={32} overFrame mirrored />
              <span className="truncate text-xs font-bold text-text">{character.name}</span>
            </div>
          ))}
        </SideScroller>
      </div>
    ),
  },
} satisfies Cards
