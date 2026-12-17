import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { ScreenBackdrop } from '../../parts/templates/ThemeBackdrop'

/** 기기 화면 하나. 탭 화면이라 하단 바 자리와 안전영역 페이드가 바닥에 선다 */
const SCREEN = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: DESIGN_SCREEN_LAYOUT.windowHeightPx }
/** Figma 화면 셸의 자리 카드 셋. 높이 180 에 글자 `카드` 다 */
const SLOTS = [0, 1, 2] as const

export const cards: Cards = {
  ScreenScroll: {
    height: SCREEN.height + 40,
    width: cardWidth(SCREEN.width),
    render: () => (
      <div className="relative flex flex-col overflow-hidden" style={SCREEN}>
        <ScreenBackdrop>
          <ScreenScroll
            header={
              <PageHeader>
                <PageHeaderTitleRow fetchedAt="2026-12-09T12:34:56">
                  <Text className="text-lg font-bold text-text">보스 수입</Text>
                </PageHeaderTitleRow>
              </PageHeader>
            }
          >
            <View className="gap-3 px-4">
              {SLOTS.map((slot) => (
                <Card key={slot} className="p-4" style={{ height: 180 }}>
                  <Text className="text-sm text-text-muted">카드</Text>
                </Card>
              ))}
            </View>
          </ScreenScroll>
        </ScreenBackdrop>
      </div>
    ),
  },
}
