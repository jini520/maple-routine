import { Children, isValidElement, type ReactNode } from 'react'
import { View } from 'react-native'

import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'

/** 두 열일 때 열 사이의 반. 칸마다 양옆에 반씩 비우고 바깥 상자가 그만큼 넓어진다 */
const HALF_GAP_PX = 4

/**
 * 본문의 줄 한 무리. 폰은 상자 없이 그대로, 중간 폭은 한 열, 넓은 폭은 두 열로 놓는 상자.
 *
 * 열 수만 바뀌고 트리는 그대로다. 줄마다 상자로 묶으면 태블릿을 돌릴 때 줄이 다시 마운트돼, 줄이 연 드롭 시트가 닫힌다.
 *
 * @example <AccordionRows>{weeklyRows.map((row) => bossRow(row))}</AccordionRows>
 */
export function AccordionRows(props: { children: ReactNode }): React.JSX.Element {
  const kind = useScreenLayout((layout) => layout.kind)
  if (!isTabletLayout({ kind })) return <>{props.children}</>

  const wide = kind === 'wide'
  return (
    <View className="flex-row flex-wrap" style={{ marginHorizontal: -HALF_GAP_PX, rowGap: wide ? HALF_GAP_PX * 2 : 6 }}>
      {Children.toArray(props.children).map((row, index) => (
        <View
          key={isValidElement(row) ? row.key : index}
          testID="accordion-row-cell"
          style={{ width: wide ? '50%' : '100%', paddingHorizontal: HALF_GAP_PX }}
        >
          {row}
        </View>
      ))}
    </View>
  )
}
