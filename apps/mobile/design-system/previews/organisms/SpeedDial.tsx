import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { ProfitIcon, ShoppingCartIcon } from '../../parts/atoms/Icon'
import { BottomBar } from '../../parts/organisms/BottomBar'
import { SpeedDial } from '../../parts/organisms/SpeedDial'

const none = (): void => undefined

/** 가계부 화면의 ＋ 가 펴는 두 항목. 앱 화면과 같은 이름 · 설명 · 그림이다 */
const ACTIONS = [
  { key: 'income', label: '수입', description: '사냥 · 아이템 판매 등을 기록', accessibilityLabel: '수입 추가', Icon: ProfitIcon, onSelect: none },
  { key: 'expense', label: '지출', description: '컨텐츠 · 아이템 구매 등을 기록', accessibilityLabel: '지출 추가', Icon: ShoppingCartIcon, onSelect: none },
]

/** 하단 바와 ＋ 가 함께 선 기기 아래쪽 장면 */
function Scene(props: { open: boolean }): React.JSX.Element {
  return (
    <div className="relative overflow-hidden" style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: 320 }}>
      <BottomBar page="Cashbook" pageBelow={null} navigation={{ openLayer: none, goBack: none }} />
      <SpeedDial label="기록 추가" actions={ACTIONS} initialOpen={props.open} />
    </div>
  )
}

export const cards: Cards = {
  SpeedDial: {
    height: 360,
    width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx * 2 + 24),
    render: () => (
      <div className="flex flex-row gap-6">
        <Scene open={false} />
        <Scene open />
      </div>
    ),
  },
}
