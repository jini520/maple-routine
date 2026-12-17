import type { Cards } from '../../card'
import { SparkLine } from '../../parts/molecules/SparkLine'
import { useThemeAppearance } from '../../theme'

/** Figma `SparkLine` 의 꺾은선 여덟 점. 마지막 날이 가장 높다 */
const VALUES = [0, 2, 1, 4, 3, 6, 5, 8]

function SparkLines(): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <div className="flex w-[120px] flex-col gap-6">
      <SparkLine values={VALUES} color={definition.primary} height={32} strokeWidth={2} inset={4} fillOpacity={0.12} endDotRadius={3} />
      {/* 값을 받지 못한 today 위젯의 평평한 선 */}
      <SparkLine values={[]} color={definition.primary} height={32} strokeWidth={1.5} inset={8} lineOpacity={0.4} />
    </div>
  )
}

export const cards: Cards = {
  SparkLine: { height: 120, render: () => <SparkLines /> },
}
