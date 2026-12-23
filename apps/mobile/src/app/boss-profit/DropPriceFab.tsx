/**
 * 아이템 가격 입력으로 가는 떠 있는 버튼. 보스 수익의 주간 탭에만 선다.
 *
 * 자리와 크기가 가계부의 ＋ 와 같다. 값은 `lib/fab-metrics.ts` 하나에서 오고, 그리는 자리는
 * `BottomBarOverlay` 포털 안이다. 화면 안에서 그리면 `zIndex` 를 얼마로 주든 떠 있는 하단바
 * 아래로 간다.
 *
 * 원 안의 태그가 가끔 구멍을 축으로 흔들린다. 값은 `drop-price-fab-motion.ts` 가 든다.
 *
 * 원 오른쪽 위에 보고 있는 주의 가격 미입력 건수가 선다. 수익 내역 상자가 미입력 줄을 안 싣는
 * 대신 이 배지가 그 신호를 받는다.
 *
 * @see docs/features/item-drop.md 의 `떠 있는 버튼`
 */
import { View } from 'react-native'
import Animated, { Easing, useAnimatedStyle } from 'react-native-reanimated'

import { TagIcon } from '../../components/atoms'
import { Fab, FabAnchor, FabCountBadge } from '../../components/molecules/Fab/Fab'
import { BottomBarOverlay } from '../../components/organisms/BottomBar/BottomBarOverlay'
import { useUnpricedDropCount } from '@maple-routine/core/features/boss-profit/use-unpriced-drop-count'
import { useLoopedValue } from '../../hooks/useLoopedValue'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { TAG_SWING_LOOP_MS, TAG_SWING_PIVOT, tagSwingDegrees } from './drop-price-fab-motion'

/**
 * 애니메이션이 붙는 상자. `nativewind-interop` 에 등록된 `Animated.View` 를 쓰지 않는다.
 *
 * 등록된 컴포넌트에 정적 스타일과 애니메이션 스타일을 한 배열로 넘기면 정적 쪽이 사라진다.
 */
const AnimatedBox = Animated.createAnimatedComponent(View)

export function DropPriceFab(props: {
  /** 보스 수익 주간 탭이 보고 있는 주. 버튼이 여는 가격 입력 화면도 그 주로 열린다. */
  periodKey: string
}): React.JSX.Element {
  const navigation = useScreenNavigation()
  // 모르는 수(`null`)와 0 은 배지를 안 세운다.
  const unpriced = useUnpricedDropCount(props.periodKey)
  const showsBadge = unpriced !== null && unpriced > 0

  // 움직임 줄이기면 진행률이 0 에 머문다. 그 값에서 각도가 0 이라 끄는 분기를 따로 둘 필요가 없다.
  const progress = useLoopedValue({
    from: 0,
    to: 1,
    durationMs: TAG_SWING_LOOP_MS,
    easing: Easing.linear,
  })

  const swing = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tagSwingDegrees(progress.value)}deg` }],
  }))

  return (
    <BottomBarOverlay>
      <FabAnchor testID="drop-price-fab">
        <Fab
          elevationTestID="drop-price-fab-elevation"
          // 배지가 `9+` 여도 스크린리더는 실제 수를 읽는다.
          label={showsBadge ? `아이템 가격 입력, 미입력 ${unpriced}건` : '아이템 가격 입력'}
          // 버튼은 주간 탭에만 선다. 가격 입력 화면은 보스 수익 스토어를 안 읽으므로 보던 주를 넘긴다.
          onPress={() => navigation.navigate('DropPrice', { cycle: 'weekly', periodKey: props.periodKey })}
        >
          <AnimatedBox testID="drop-price-fab-tag" style={[{ transformOrigin: TAG_SWING_PIVOT }, swing]}>
            <TagIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
          </AnimatedBox>
        </Fab>
        <FabCountBadge testID="drop-price-fab-badge" count={unpriced ?? 0} />
      </FabAnchor>
    </BottomBarOverlay>
  )
}
