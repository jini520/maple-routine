/**
 * 떠 있는 ＋ 원 molecule 의 브라우저 판. 테마색 원과 테마 그림자 한 겹. 그림자는 원을 감싼 바깥 상자가 든다
 */
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { createContext, useContext } from 'react'

import type { FabProps } from '../../../src/components/molecules/Fab/Fab'
import { FAB_LIFT_PX, FAB_SHADOW, FAB_SIDE_PX, type FabPlacement } from '../../../src/lib/fab-metrics'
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
 * 떠 있는 원의 자리. 하단 바를 그리는 탭 화면 틀이 앱의 `useFabPlacement` 와 같은 값을 내린다. 바가 없는 카드 · 부품 칸은 감싼 상자의
 * 아래 · 오른쪽 끝에서 뜨는 높이 · 옆 여백만큼 띄운다
 */
export const FabPlacementContext = createContext<FabPlacement>({ bottomPx: FAB_LIFT_PX, rightPx: FAB_SIDE_PX })

/** 홀로 뜨는 ＋ 의 자리 상자. 감싼 상자의 아래 · 오른쪽 끝에서 `FabPlacementContext` 만큼 떨어진 자리 */
export function FabAnchor(props: { children: React.ReactNode; testID?: string }): React.JSX.Element {
  const placement = useContext(FabPlacementContext)
  return (
    <View testID={props.testID} style={{ bottom: placement.bottomPx, right: placement.rightPx }} className="absolute">
      {props.children}
    </View>
  )
}
