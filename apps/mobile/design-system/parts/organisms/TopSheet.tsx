/**
 * 상단 시트 organism 의 브라우저 판. 앱처럼 가장 가까운 자리 잡은 상자(카드의 장면 상자)를 덮는 층에 스크림을 깔고, 열린 시트를 위에서
 * 내려온 자리에 세운다. 끌기와 들고 나는 움직임은 그리지 않는다.
 *
 * 위아래 안전영역은 브라우저 판이 그리는 기기(`device.ts`)의 값이다. 키보드는 없다
 */
import type { CSSProperties } from 'react'

import { sheetMaxWidthPx } from '../../../src/components/organisms/BottomSheet/sheet-metrics'
import type { TopSheet as AppTopSheet } from '../../../src/components/organisms/TopSheet/TopSheet'
import { TOP_SHEET_SIDE_GAP_PX, topSheetMaxHeight } from '../../../src/components/organisms/TopSheet/top-sheet-drag'
import { buildSheetScopeVariables } from '../../../src/theme/theme-vars'
import { DESIGN_BOTTOM_SAFE_AREA_PX, DESIGN_TOP_SAFE_AREA_PX, useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'

/** 시트 높이 상한이 장면 높이에서 빼는 몫. 창 높이를 0 으로 주면 앱의 상한 계산이 뺄 몫만 낸다 */
const HEIGHT_CUT_PX = -topSheetMaxHeight({ windowHeight: 0, keyboardHeight: 0, topInset: DESIGN_TOP_SAFE_AREA_PX, bottomInset: DESIGN_BOTTOM_SAFE_AREA_PX })

/**
 * 스크림을 깐 층과 위에 선 열린 시트. 스크림을 누르면 `onClose` 를 부른다
 * @example <TopSheet label="API 키 입력" onClose={close}>{내용}</TopSheet>
 */
export function TopSheet(props: Parameters<typeof AppTopSheet>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const layout = useDesignLayout()
  const testId = props.testId ?? 'top-sheet'
  const sheet: CSSProperties = {
    position: 'absolute',
    top: DESIGN_TOP_SAFE_AREA_PX,
    left: TOP_SHEET_SIDE_GAP_PX,
    right: TOP_SHEET_SIDE_GAP_PX,
    // 왼쪽 · 오른쪽을 둘 다 준 절대 배치에 최대 폭과 양쪽 자동 여백을 주면 넓은 상자에서 가운데에 선다
    maxWidth: sheetMaxWidthPx(layout),
    marginLeft: 'auto',
    marginRight: 'auto',
    maxHeight: `calc(100% - ${HEIGHT_CUT_PX}px)`,
  }
  return (
    <View testID={`${testId}-layer`} className="absolute inset-0">
      <Pressable testID={`${testId}-scrim`} role="button" aria-label="닫기" onPress={props.onClose} className="flex-1 bg-scrim" />
      <View testID={testId} aria-label={props.label} style={sheet}>
        <View
          style={{ ...(buildSheetScopeVariables(definition) as CSSProperties), flexShrink: 1 }}
          className="overflow-hidden rounded-[28px] bg-surface"
        >
          <View className="px-5 pb-2 pt-5" style={{ flexShrink: 1, overflowY: 'auto' }}>
            {props.children}
            <View className="mt-4 h-[5px] w-9 self-center rounded-full bg-text-disabled" />
          </View>
        </View>
      </View>
    </View>
  )
}
