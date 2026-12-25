import type { Cards } from '../../card'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'

/** 마지막 줄이 덜 차는 다섯 칸 */
const NAMES = ['자쿰', '매그너스', '힐라', '피에르', '반반'] as const

export const cards: Cards = {
  ColumnGrid: {
    height: 320,
    render: () => (
      <div className="flex flex-col gap-6">
        {[2, 3].map((columns) => (
          <div key={columns} className="flex flex-col gap-1">
            <span className="text-xs text-text-muted">{columns}열</span>
            <ColumnGrid columns={columns}>
              {NAMES.map((name) => (
                <View key={name} className="grow rounded-xl bg-surface p-3">
                  <Text className="text-sm font-bold text-text">{name}</Text>
                </View>
              ))}
            </ColumnGrid>
          </div>
        ))}
      </div>
    ),
  },
}
