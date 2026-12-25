/** 태블릿에서만 두르는 열 상자의 브라우저 판. 폰에서는 자식만 그린다 */
import type { TabletColumn as AppTabletColumn } from '../../../src/app/utility/TabletColumn'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { View } from '../../native'

/**
 * 태블릿의 열 하나
 * @example <TabletColumn testID="item-split-inputs" className="min-w-0 flex-1 gap-4">{cards}</TabletColumn>
 */
export function TabletColumn(props: Parameters<typeof AppTabletColumn>[0]): React.JSX.Element {
  if (!isTabletLayout(useDesignLayout())) return <>{props.children}</>
  return (
    <View testID={props.testID} className={props.className} style={{ width: props.width }}>
      {props.children}
    </View>
  )
}
