import type { Cards } from '../../card'
import { donutStepColors } from '../../../src/components/molecules/DonutRing/donut-steps'
import { Text } from '../../parts/atoms/Text'
import { DonutRing } from '../../parts/molecules/DonutRing'
import { useThemeAppearance } from '../../theme'

/** Figma `DonutRing` 의 조각 다섯 비율과 가운데 글자. 조각 색은 테마 `primary` 의 다섯 단계 */
const SHARES = [30, 24, 20, 15, 11]
const SIZE = 96
const THICKNESS = 12

function DonutRings(): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const colors = donutStepColors(definition.primary, definition.surface, definition.mode)
  const slices = SHARES.map((value, index) => ({ key: `slice-${index + 1}`, value, color: colors[index]! }))
  return (
    <div className="inline-flex flex-row gap-6 rounded-[22px] bg-surface p-6">
      <DonutRing size={SIZE} thickness={THICKNESS} slices={slices} emptyColor={definition.surface2} label="조각 다섯">
        <Text className="text-sm font-bold text-text">1.2억</Text>
      </DonutRing>
      <DonutRing size={SIZE} thickness={THICKNESS} slices={[]} emptyColor={definition.surface2} label="조각 없음">
        <Text className="text-sm font-bold text-text">0</Text>
      </DonutRing>
    </div>
  )
}

export const cards: Cards = {
  DonutRing: { height: 180, render: () => <DonutRings /> },
}
