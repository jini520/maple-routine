/**
 * 자식을 한 줄에 `columns` 개씩 같은 폭으로 놓는 격자. 태블릿이 줄과 카드를 여러 열로 놓을 때 쓴다.
 *
 * RN 에는 CSS 격자가 없어 칸에 비율 폭을 주고 다음 줄로 넘긴다. 줄마다 상자로 묶으면 화면을 돌려 열 수가 바뀔 때 칸이 다른 상자로
 * 옮겨 가서 모두 다시 마운트된다. 한 줄의 칸은 높이가 같으므로, 칸을 채울 카드는 `grow` 를 갖는다.
 * 한 열이면 상자를 두르지 않아 폰 화면의 트리가 그대로다.
 *
 * @example <ColumnGrid columns={isTablet ? 2 : 1}>{rows.map((row) => <Row key={row.id} row={row} />)}</ColumnGrid>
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

/**
 * 한 칸의 폭. 레이아웃 엔진이 32비트 소수로 더해 딱 나눈 값은 부모보다 조금 넓어질 수 있고, 그러면 마지막 칸이 다음 줄로 밀린다.
 * 그래서 눈에 보이지 않을 만큼(폭 1,400 에서 0.014px) 좁힌다.
 */
function cellWidth(columns: number): `${number}%` {
  return `${100 / columns - 0.001}%`
}

export function ColumnGrid({ columns, gapPx = 8, rowGapPx = gapPx, testID, children }: ColumnGridProps): React.JSX.Element {
  if (columns <= 1) return <>{children}</>

  return (
    <View testID={testID} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gapPx / 2, rowGap: rowGapPx }}>
      {Children.toArray(children).map((item, index) => (
        <View
          key={isValidElement(item) ? item.key : index}
          testID={testID === undefined ? undefined : `${testID}-cell`}
          style={{ width: cellWidth(columns), paddingHorizontal: gapPx / 2 }}
        >
          {item}
        </View>
      ))}
    </View>
  )
}
