import type { Cards } from '../../card'
import { ProgressRing } from '../../parts/atoms/ProgressRing'
import { useThemeAppearance } from '../../theme'

const DIRECTIONS = ['cw', 'ccw'] as const

/** 연속 · 쪼갠 링을 두 방향으로. 색은 호출부(오늘의 결정 한도)처럼 테마의 `track` · `primary` 다 */
function Rings() {
  const { definition } = useThemeAppearance()
  const ring = { size: 40, stroke: 4, track: definition.track, fill: definition.primary }
  return (
    <div className="flex flex-row items-center gap-6">
      {DIRECTIONS.map((direction) => (
        <ProgressRing key={`c${direction}`} {...ring} direction={direction} progress={{ kind: 'continuous', ratio: 0.65 }} />
      ))}
      {DIRECTIONS.map((direction) => (
        <ProgressRing key={`s${direction}`} {...ring} direction={direction} progress={{ kind: 'segments', cleared: 3, total: 4, gap: 4 }} />
      ))}
    </div>
  )
}

export const cards: Cards = {
  ProgressRing: {
    height: 100,
    render: () => <Rings />,
  },
}
