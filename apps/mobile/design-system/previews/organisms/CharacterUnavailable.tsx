import { cardWidth, type Cards } from '../../card'
import { View } from '../../native'
import { CharacterUnavailableNotice } from '../../parts/organisms/CharacterUnavailable'

/** 화면 좌우 여백을 뺀 안내 폭 */
const NOTICE_WIDTH = 358

export const cards: Cards = {
  CharacterUnavailable: {
    height: 280,
    width: cardWidth(NOTICE_WIDTH),
    render: () => (
      <View style={{ width: NOTICE_WIDTH }}>
        <CharacterUnavailableNotice onOpenCharacterManage={() => undefined} />
      </View>
    ),
  },
}
