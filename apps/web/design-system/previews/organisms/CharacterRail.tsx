import { CharacterRail, CharacterRailList, CharacterRailSlot, type CharacterRailEntry } from '../../../src/components/organisms/CharacterRail'
import type { Cards } from '../../card'
import { ADELE, CHEONGMYO, DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_MAPLE_ID_NAMES, KANG_EUNHO, SENA } from '../../demo'

const noop = () => undefined

/** 컨텐츠 스케줄러 레일의 칸. 왼쪽 일일 · 오른쪽 주간 링이다 */
const CONTENT_ENTRIES: readonly CharacterRailEntry[] = DEMO_CHARACTERS.map((character, index) => ({
  key: character.ocid,
  name: character.name,
  level: character.level,
  imageUrl: character.imageUrl,
  rings: [
    { label: '일일', completed: index % 3, total: 4 },
    { label: '주간', completed: index === 0 ? 5 : 1, total: 5 },
  ],
}))

export const cards = {
  CharacterRailSlot: {
    height: 110,
    render: () => (
      <div className="flex items-center gap-4 rounded-[24px] bg-bg p-4">
        <CharacterRailSlot
          entry={{ key: ADELE.ocid, name: ADELE.name, level: ADELE.level, imageUrl: ADELE.imageUrl, rings: [{ label: '주간', completed: 7, total: 12 }] }}
          selected
          onSelect={noop}
        />
        <CharacterRailSlot
          entry={{ key: KANG_EUNHO.ocid, name: KANG_EUNHO.name, level: KANG_EUNHO.level, imageUrl: KANG_EUNHO.imageUrl, rings: [{ label: '주간', completed: 12, total: 12 }] }}
          selected={false}
          onSelect={noop}
        />
        <CharacterRailSlot entry={{ key: SENA.ocid, name: SENA.name, level: SENA.level, imageUrl: SENA.imageUrl, rings: [] }} selected onSelect={noop} />
        {/* 공유 탭의 메이플 ID 칸. 얼굴은 대표 캐릭터이고 레벨 없이 별칭만 돈다 */}
        <CharacterRailSlot
          entry={{ key: DEMO_MAPLE_ID, name: DEMO_MAPLE_ID_NAMES[DEMO_MAPLE_ID], level: null, imageUrl: CHEONGMYO.imageUrl, rings: [] }}
          selected={false}
          onSelect={noop}
        />
      </div>
    ),
  },
  CharacterRailList: {
    height: 110,
    render: () => (
      <div className="w-[390px] rounded-[24px] bg-bg py-4">
        <CharacterRailList label="캐릭터">
          {DEMO_CHARACTERS.map((character, index) => (
            <CharacterRailSlot
              key={character.ocid}
              entry={{ key: character.ocid, name: character.name, level: character.level, imageUrl: character.imageUrl, rings: [] }}
              selected={index === 0}
              onSelect={noop}
            />
          ))}
        </CharacterRailList>
      </div>
    ),
  },
  CharacterRail: {
    height: 110,
    render: () => (
      <div className="w-[600px] rounded-[24px] bg-bg p-4">
        <CharacterRail label="캐릭터" entries={CONTENT_ENTRIES} selectedKey={ADELE.ocid} onSelect={noop} />
      </div>
    ),
  },
} satisfies Cards
