/**
 * 태블릿에서만 두르는 열 상자. 폰에서는 상자 없이 자식만 그려 화면의 트리가 그대로다.
 *
 * @example
 * <TabletColumn testID="item-split-inputs" className="min-w-0 flex-1 gap-4">
 *   {cards}
 * </TabletColumn>
 */
import type { ReactNode } from 'react'
import { View } from 'react-native'

import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'

export function TabletColumn(props: { testID: string; className?: string; width?: number; children: ReactNode }): React.JSX.Element {
  if (!isTabletLayout(useScreenLayout())) return <>{props.children}</>
  return (
    <View testID={props.testID} className={props.className} style={{ width: props.width }}>
      {props.children}
    </View>
  )
}
