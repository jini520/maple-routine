import { mvpGrades } from '@maple-routine/core/lib/mvp/grades'

import type { Cards } from '../../card'
import { View } from '../../native'
import { MvpPlate } from '../../parts/molecules/MvpPlate'

export const cards: Cards = {
  MvpPlate: {
    height: 100,
    render: () => (
      <View className="gap-3">
        {[20, 18].map((height) => (
          <View key={height} className="flex-row items-center gap-2">
            {mvpGrades().map((grade) => (
              <MvpPlate key={grade.key} grade={grade.key} height={height} />
            ))}
          </View>
        ))}
      </View>
    ),
  },
}
