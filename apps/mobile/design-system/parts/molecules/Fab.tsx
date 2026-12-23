/**
 * 떠 있는 ＋ 원 molecule 의 브라우저 판. 테마색 원과 테마 그림자 한 겹. 그림자는 원을 감싼 바깥 상자가 든다
 */
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { createContext, useContext } from 'react'

import type { FabProps } from '../../../src/components/molecules/Fab/Fab'
import { FAB_LIFT_PX, FAB_SHADOW, FAB_SIDE_PX, FAB_STACK_PX, type FabPlacement } from '../../../src/lib/fab-metrics'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { Text } from '../atoms/Text'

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

/** 홀로 뜨는 ＋ 의 자리 상자. 감싼 상자의 아래 · 오른쪽 끝에서 `FabPlacementContext` 만큼 떨어진 자리고, `stacked` 면 ＋ 바로 위다 */
export function FabAnchor(props: { children: React.ReactNode; testID?: string; stacked?: boolean }): React.JSX.Element {
  const placement = useContext(FabPlacementContext)
  return (
    <View testID={props.testID} style={{ bottom: placement.bottomPx + (props.stacked === true ? FAB_STACK_PX : 0), right: placement.rightPx }} className="absolute">
      {props.children}
    </View>
  )
}

/** 배지에 그대로 적는 가장 큰 수. 넘으면 `9+` 다 */
const BADGE_MAX_COUNT = 9

/** 원 오른쪽 위의 빨간 수 배지. 0 이면 그리지 않는다 */
export function FabCountBadge(props: { count: number; testID: string }): React.JSX.Element | null {
  if (props.count <= 0) return null
  return (
    <View
      testID={props.testID}
      pointerEvents="none"
      aria-hidden
      className="absolute right-0 top-0 h-4.5 min-w-[18px] items-center justify-center rounded-full bg-error px-1"
    >
      <Text className="text-9 font-bold leading-none text-on-error">{props.count > BADGE_MAX_COUNT ? `${BADGE_MAX_COUNT}+` : String(props.count)}</Text>
    </View>
  )
}
