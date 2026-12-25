/**
 * 본문의 줄 한 무리의 브라우저 판. 폰은 상자 없이 그대로, 태블릿은 중간 폭이 한 열, 넓은 폭이 두 열이다
 */
import { Children, isValidElement } from 'react'

import type { AccordionRows as AppAccordionRows } from '../../../src/app/boss-profit/AccordionRows'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { View } from '../../native'

/** 두 열일 때 열 사이의 반 */
const HALF_GAP_PX = 4

export function AccordionRows(props: Parameters<typeof AppAccordionRows>[0]): React.JSX.Element {
  const layout = useDesignLayout()
  if (!isTabletLayout(layout)) return <>{props.children}</>

  const wide = layout.kind === 'wide'
  return (
    <View className="flex-row flex-wrap" style={{ marginHorizontal: -HALF_GAP_PX, rowGap: wide ? HALF_GAP_PX * 2 : 6 }}>
      {Children.toArray(props.children).map((row, index) => (
        <View key={isValidElement(row) ? row.key : index} style={{ width: wide ? '50%' : '100%', paddingHorizontal: HALF_GAP_PX }}>
          {row}
        </View>
      ))}
    </View>
  )
}
