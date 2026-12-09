import type { Cards } from '../../card'
import { DEMO_MVP_GRADE } from '../../demo'
import { View } from '../../native'
import { MvpGradeGrid } from '../../parts/molecules/MvpGradeGrid'

export const cards: Cards = {
  MvpGradeGrid: {
    height: 180,
    render: () => (
      <View className="gap-4" style={{ width: 360 }}>
        <MvpGradeGrid selected={DEMO_MVP_GRADE} onSelect={() => undefined} />
        <MvpGradeGrid selected={null} onSelect={() => undefined} />
      </View>
    ),
  },
}
