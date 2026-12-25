/**
 * 자식을 한 줄에 `columns` 개씩 같은 폭으로 놓는 격자. 태블릿이 줄과 카드를 여러 열로 놓을 때 쓴다.
 *
 * RN 에는 CSS 격자가 없어 줄마다 상자로 묶는다. 한 줄의 칸은 높이가 같으므로, 칸을 채울 카드는 `grow` 를 갖는다.
 * 한 열이면 상자를 두르지 않아 폰 화면의 트리가 그대로다.
 *
 * @example <ColumnGrid columns={isTabletLayout(layout) ? 2 : 1}>{rows.map((row) => <Row key={row.id} row={row} />)}</ColumnGrid>
 */
import { Children, isValidElement, type ReactNode } from 'react'
import { View } from 'react-native'

export interface ColumnGridProps {
  columns: number
  /** 열 사이. 줄 사이도 이 값이고, 다르면 `rowGapPx` 로 준다 */
  gapPx?: number
  rowGapPx?: number
  testID?: string
  children: ReactNode
}

export function ColumnGrid({ columns, gapPx = 8, rowGapPx = gapPx, testID, children }: ColumnGridProps): React.JSX.Element {
  if (columns <= 1) return <>{children}</>

  const items = Children.toArray(children)
  const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => items.slice(row * columns, (row + 1) * columns))

  return (
    <View testID={testID} style={{ gap: rowGapPx }}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} testID={testID === undefined ? undefined : `${testID}-row`} style={{ flexDirection: 'row', gap: gapPx }}>
          {/* 마지막 줄의 남은 칸도 자리를 차지해야 앞 칸이 늘어나지 않는다 */}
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
