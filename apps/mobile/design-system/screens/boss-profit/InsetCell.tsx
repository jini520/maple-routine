/**
 * 펼친 카드 안의 한 줄 칸의 브라우저 판. 카드 바탕 위에 한 겹 더 깐 칸이고, 고가 드롭이 든 줄이면 칸 전면에 홀로그램 빛을 깐다
 */
import type { InsetCell as AppInsetCell } from '../../../src/app/boss-profit/InsetCell'
import { View } from '../../native'
import { HologramSheen } from '../../parts/organisms/HologramSheen'

export function InsetCell(props: Parameters<typeof AppInsetCell>[0]): React.JSX.Element {
  return (
    <View className="rounded-[10px] bg-surface">
      <View testID={props.testID} className={`rounded-[10px] bg-card-inset ${props.className}`}>
        {props.sheen === true && <HologramSheen variant="row" testID="boss-row-sheen" />}
        {props.children}
      </View>
    </View>
  )
}
