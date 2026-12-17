import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'
import { EntryScroll } from '../../parts/templates/EntryScroll'
import { ScreenBackdrop } from '../../parts/templates/ThemeBackdrop'

/** 기기 화면 하나. 뒤로가기 머리 줄과 바닥에 고정된 액션 바가 선다 */
const SCREEN = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: DESIGN_SCREEN_LAYOUT.windowHeightPx }
/** Figma 입력 화면의 자리 칸 둘. 높이 120 에 글자 `입력 칸` 이다 */
const SLOTS = [0, 1] as const

function noop(): void {}

export const cards: Cards = {
  EntryScroll: {
    height: SCREEN.height + 40,
    width: cardWidth(SCREEN.width),
    render: () => (
      <div className="relative flex flex-col overflow-hidden" style={SCREEN}>
        <ScreenBackdrop>
          <EntryScroll
            onBack={noop}
            footer={
              <Button variant="primary" onPress={noop} className="w-full flex-row items-center justify-center">
                확인
              </Button>
            }
          >
            <View className="gap-3">
              <Text className="text-lg font-bold text-text">입력 화면 제목</Text>
              {SLOTS.map((slot) => (
                <Card key={slot} className="p-4" style={{ height: 120 }}>
                  <Text className="text-sm text-text-muted">입력 칸</Text>
                </Card>
              ))}
            </View>
          </EntryScroll>
        </ScreenBackdrop>
      </div>
    ),
  },
}
