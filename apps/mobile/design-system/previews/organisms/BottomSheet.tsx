import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { BottomSheet, SheetActionButton } from '../../parts/organisms/BottomSheet'

/** 시트가 뜨는 장면 상자. 폭은 Figma 시트(370)에 옆 간격 둘을 더한 휴대폰 폭이다 */
const SCENE = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: 260 }
/** 바닥 줄 버튼 하나의 폭. 장면 시트의 바닥 줄 안쪽 폭이다 */
const BUTTON_WIDTH = 338

function noop(): void {}

function Label(props: { children: string }): React.JSX.Element {
  return <span className="text-xs text-text-muted">{props.children}</span>
}

export const cards: Cards = {
  BottomSheet: {
    height: 504,
    width: cardWidth(SCENE.width),
    render: () => (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Label>BottomSheet · header · footer</Label>
          <div className="relative overflow-hidden rounded-[12px] bg-bg" style={SCENE}>
            <BottomSheet
              label="시트 제목"
              onClose={noop}
              header={<Text className="px-2 text-base font-bold text-text">시트 제목</Text>}
              footer={<SheetActionButton label="저장" onPress={noop} />}
            >
              <View className="px-4 py-2">
                <Text className="text-sm text-text">시트 내용</Text>
              </View>
            </BottomSheet>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label>SheetActionButton · enabled · disabled · busy</Label>
          <div className="flex flex-col gap-3" style={{ width: BUTTON_WIDTH }}>
            <SheetActionButton label="저장" onPress={noop} />
            <SheetActionButton label="저장" onPress={noop} disabled />
            <SheetActionButton label="저장" onPress={noop} busy />
          </div>
        </div>
      </div>
    ),
  },
}
