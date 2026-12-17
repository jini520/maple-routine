import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { ErrorBoundary } from '../../parts/organisms/ErrorBoundary'

/** 폴백이 화면 하나를 채운 장면. 높이는 Figma 의 폴백 장면(480)이다 */
export const cards: Cards = {
  ErrorBoundary: {
    height: 520,
    width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx),
    render: () => (
      <div className="flex flex-col" style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: 480 }}>
        <ErrorBoundary onRestart={() => undefined} initialError>
          {null}
        </ErrorBoundary>
      </div>
    ),
  },
}
