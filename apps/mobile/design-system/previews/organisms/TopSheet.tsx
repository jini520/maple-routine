import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { Text } from '../../parts/atoms/Text'
import { TopSheet } from '../../parts/organisms/TopSheet'

/** 시트가 내려오는 장면 상자. 휴대폰 폭이고, 시트는 안드로이드 상단 안전영역 아래에 선다 */
const SCENE = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: 200 }

function noop(): void {}

export const cards: Cards = {
  TopSheet: {
    height: 220,
    width: cardWidth(SCENE.width),
    render: () => (
      <div className="relative overflow-hidden rounded-[12px] bg-bg" style={SCENE}>
        <TopSheet label="상단 시트" onClose={noop}>
          <Text className="text-sm text-text">위에서 내려오는 시트 내용</Text>
        </TopSheet>
      </div>
    ),
  },
}
