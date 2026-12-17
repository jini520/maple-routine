import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import { cardWidth, type Cards } from '../../card'
import { DEMO_MAPLE_ID, DEMO_MAPLE_ID_NAMES } from '../../demo'
import { View } from '../../native'
import { WidgetSelect } from '../../parts/organisms/WidgetSelect'

/** 공유 컨텐츠 위젯의 메이플 ID 보기 */
const MAPLE_IDS = Object.entries(DEMO_MAPLE_ID_NAMES).map(([value, label]) => ({ value, label }))
/** 데모 캐릭터의 월드. MASPI 월드 고르개처럼 엠블럼이 선다 */
const WORLDS = ['scania', 'luna', 'elysium'].map((key) => ({ value: key, label: worldNameOf(key, key), icon: worldEmblemUrl(key) }))

/** 버튼이 선 장면의 폭 */
const SCENE_WIDTH = 240

/** 위젯 카드 오른쪽 끝에 선 버튼. 칸 색이 화면 바탕과 같아 카드 위에 둔다 */
function MapleIdScene(props: { open: boolean }): React.JSX.Element {
  return (
    <View className="items-end rounded-[14px] bg-surface p-3" style={{ width: SCENE_WIDTH }}>
      <WidgetSelect
        label="공유 컨텐츠를 볼 메이플 ID"
        testID={`shared-maple-id-select-${props.open ? 'open' : 'closed'}`}
        options={MAPLE_IDS}
        selected={DEMO_MAPLE_ID}
        onSelect={() => undefined}
        initialOpen={props.open}
      />
    </View>
  )
}

/** 화면 바탕에 바로 선 월드 버튼 */
function WorldScene(props: { open: boolean }): React.JSX.Element {
  return (
    <View className="items-end" style={{ width: SCENE_WIDTH }}>
      <WidgetSelect
        label="월드"
        testID={`maspi-world-${props.open ? 'open' : 'closed'}`}
        options={WORLDS}
        selected="scania"
        onSelect={() => undefined}
        onPage
        initialOpen={props.open}
      />
    </View>
  )
}

export const cards: Cards = {
  WidgetSelect: {
    height: 360,
    width: cardWidth(SCENE_WIDTH * 2 + 24),
    render: () => (
      <View className="gap-6">
        <View className="flex-row items-start gap-6" style={{ height: 150 }}>
          <MapleIdScene open={false} />
          <MapleIdScene open />
        </View>
        <View className="flex-row items-start gap-6" style={{ height: 150 }}>
          <WorldScene open={false} />
          <WorldScene open />
        </View>
      </View>
    ),
  },
}
