/**
 * 아이템 가격 입력으로 가는 떠 있는 원의 브라우저 판. 하단 바 위 층의 오른쪽 아래에 서고, 값을 안 매긴 드롭이 있으면 그 수를 배지로 단다.
 * 앱은 꼬리표 그림을 흔든다. 멈춘 장면은 흔들지 않은 모양이다
 */
import type { DropPriceFab as AppDropPriceFab } from '../../../src/app/boss-profit/DropPriceFab'
import { View } from '../../native'
import { TagIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { Fab, FabAnchor } from '../../parts/molecules/Fab'
import { BottomBarOverlay } from '../../parts/organisms/BottomBar'

const BADGE_MAX_COUNT = 9

function noop(): void {}

/** 앱은 미입력 수를 기기 기록에서 센다. 브라우저 판은 장면 값으로 받는다 */
export function DropPriceFab(props: Parameters<typeof AppDropPriceFab>[0] & { readonly unpriced?: number }): React.JSX.Element {
  const unpriced = props.unpriced ?? 0
  const showsBadge = unpriced > 0
  return (
    <BottomBarOverlay>
      <FabAnchor testID="drop-price-fab">
        <Fab
          elevationTestID="drop-price-fab-elevation"
          label={showsBadge ? `아이템 가격 입력, 미입력 ${unpriced}건` : '아이템 가격 입력'}
          onPress={noop}
        >
          <View testID="drop-price-fab-tag">
            <TagIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
          </View>
        </Fab>
        {showsBadge && (
          <View
            testID="drop-price-fab-badge"
            pointerEvents="none"
            aria-hidden
            className="absolute right-0 top-0 h-4.5 min-w-[18px] items-center justify-center rounded-full bg-error px-1"
          >
            <Text className="text-9 font-bold leading-none text-on-error">{unpriced > BADGE_MAX_COUNT ? `${BADGE_MAX_COUNT}+` : String(unpriced)}</Text>
          </View>
        )}
      </FabAnchor>
    </BottomBarOverlay>
  )
}
