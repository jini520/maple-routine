import { cardWidth, type Cards } from '../../card'
import { DEMO_DROP_PRICES } from '../../demo'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { DropEffectOverlay } from '../../parts/organisms/DropEffectOverlay'

/** 데모 가격표의 첫 아이템 */
const ITEM_KEY = Object.keys(DEMO_DROP_PRICES)[0]

/** 연출이 기기 창 하나를 덮은 장면 */
export const cards: Cards = {
  DropEffectOverlay: {
    height: DESIGN_SCREEN_LAYOUT.windowHeightPx + 40,
    width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx),
    render: () => (
      <div className="relative" style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: DESIGN_SCREEN_LAYOUT.windowHeightPx }}>
        <DropEffectOverlay itemKey={ITEM_KEY} onClose={() => undefined} />
      </div>
    ),
  },
}
