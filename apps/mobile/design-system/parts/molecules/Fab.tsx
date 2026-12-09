/**
 * 떠 있는 ＋ 원 molecule 의 브라우저 판. 테마색 원과 테마 그림자 한 겹. 그림자는 원을 감싼 바깥 상자가 든다
 */
import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import type { FabProps } from '../../../src/components/molecules/Fab/Fab'
import { FAB_LIFT_PX, FAB_SHADOW, FAB_SIDE_PX } from '../../../src/lib/fab-metrics'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'

export function Fab(props: FabProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View testID={props.elevationTestID} style={{ borderRadius: 999, boxShadow: boxShadowOf(definition.shadowColor, FAB_SHADOW) }}>
      <Pressable
        testID={props.testID}
        role="button"
        aria-label={props.label}
        onPress={props.onPress}
        className="h-14 w-14 items-center justify-center rounded-full bg-primary"
      >
        {props.children}
      </Pressable>
    </View>
  )
}

/**
 * 홀로 뜨는 ＋ 의 자리 상자. 브라우저 판은 하단바 · 안전 영역을 재지 않아서, 감싼 상자의 아래 · 오른쪽 끝에서 뜨는 높이 · 옆 여백만큼 띄운다
 */
export function FabAnchor(props: { children: React.ReactNode; testID?: string }): React.JSX.Element {
  return (
    <View testID={props.testID} style={{ bottom: FAB_LIFT_PX, right: FAB_SIDE_PX }} className="absolute">
      {props.children}
    </View>
  )
}
