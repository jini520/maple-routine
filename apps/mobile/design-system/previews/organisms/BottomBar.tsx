import type { TabRouteName } from '@maple-routine/core/navigation/route-names'

import type { BarNavigation } from '../../../src/components/organisms/BottomBar/bar-types'
import { BAR_HEIGHT } from '../../../src/lib/bottom-bar-metrics'
import { cardWidth, type Cards } from '../../card'
import { DESIGN_BOTTOM_SAFE_AREA_PX, DESIGN_SCREEN_LAYOUT } from '../../device'
import { BottomBar } from '../../parts/organisms/BottomBar'

const NAVIGATION: BarNavigation = { openLayer: () => undefined, goBack: () => undefined }

/** Figma 의 안드로이드 바 열 장과 같은 차례. 그룹 행 셋과 수입·지출 · 스케줄러 하위 행이다 */
const PAGES: readonly TabRouteName[] = ['Today', 'Cashbook', 'Utility', 'Settings', 'Profit', 'Stats', 'Inventory', 'Appointments', 'Content', 'Boss']

export const cards: Cards = {
  BottomBar: {
    height: 1000,
    width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx),
    render: () => (
      <div className="flex flex-col">
        {PAGES.map((page) => (
          <div key={page} className="relative" style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: BAR_HEIGHT + DESIGN_BOTTOM_SAFE_AREA_PX }}>
            <BottomBar page={page} pageBelow={null} navigation={NAVIGATION} />
          </div>
        ))}
      </div>
    ),
  },
}
