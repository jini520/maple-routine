import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { ADELE, DEMO_CHARACTERS } from '../../demo'
import { View } from '../../native'
import { CharacterRail } from '../../parts/organisms/CharacterRail'

/** 캐릭터마다 일일 · 주간 진행. 컨텐츠 화면처럼 링 둘이다 */
const PROGRESS: readonly (readonly [number, number])[] = [
  [4, 2],
  [6, 5],
  [1, 3],
  [3, 0],
  [5, 4],
  [2, 1],
]

export const cards: Cards = {
  CharacterRail: {
    height: 100,
    width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx),
    render: () => (
      <View style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx }}>
        <CharacterRail
          entries={DEMO_CHARACTERS.map((character, index) => ({
            ocid: character.ocid,
            characterName: character.name,
            level: character.level,
            imageUrl: character.imageUrl,
            rings: [
              { label: '일일', completed: PROGRESS[index]?.[0] ?? 0, total: 6 },
              { label: '주간', completed: PROGRESS[index]?.[1] ?? 0, total: 5 },
            ],
          }))}
          selectedOcid={ADELE.ocid}
          onSelect={() => undefined}
        />
      </View>
    ),
  },
}
