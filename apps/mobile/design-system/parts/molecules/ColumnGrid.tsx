/**
 * 여러 열 격자 molecule 의 브라우저 판. 앱처럼 줄마다 상자로 묶고, 마지막 줄의 남은 칸도 자리를 차지한다
 */
import { Children, isValidElement } from 'react'

import type { ColumnGridProps } from '../../../src/components/molecules/ColumnGrid/ColumnGrid'
import { View } from '../../native'

/**
 * 자식을 한 줄에 `columns` 개씩 같은 폭으로 놓는 격자. 한 열이면 상자를 두르지 않는다
 * @example <ColumnGrid columns={2}>{cards}</ColumnGrid>
 */
export function ColumnGrid({ columns, gapPx = 8, rowGapPx = gapPx, testID, children }: ColumnGridProps): React.JSX.Element {
  if (columns <= 1) return <>{children}</>

  const items = Children.toArray(children)
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => items.slice(row * columns, (row + 1) * columns))

  return (
    <View testID={testID} style={{ gap: rowGapPx }}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} testID={testID === undefined ? undefined : `${testID}-row`} style={{ flexDirection: 'row', gap: gapPx }}>
          {Array.from({ length: columns }, (_, column) => {
            const item = row[column]
            return (
              <View key={isValidElement(item) ? item.key : `empty-${column}`} style={{ flex: 1, minWidth: 0 }}>
                {item}
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}
