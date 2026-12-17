import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { ThemeBackdrop } from '../../parts/templates/ThemeBackdrop'

/** 기기 화면 하나. 배경 그림은 화면 전체를 덮는다 */
const SCREEN = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: DESIGN_SCREEN_LAYOUT.windowHeightPx }

export const cards: Cards = {
  ThemeBackdrop: {
    height: SCREEN.height + 40,
    width: cardWidth(SCREEN.width),
    render: () => (
      <div className="flex flex-col gap-1">
        <span className="text-xs text-text-muted">ThemeBackdrop · 배경 그림은 혼테일 · 검은마법사 테마에만 있다</span>
        <div className="relative overflow-hidden" style={SCREEN}>
          <ThemeBackdrop />
        </div>
      </div>
    ),
  },
}
