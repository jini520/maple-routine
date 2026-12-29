/**
 * 끌거나 닫을 수 없는 바텀시트. 튜토리얼의 데모 화면이 앱 셸 대신 그 자리에 그린다.
 *
 * 모양과 자리는 `BottomSheet` 와 같다. 높이가 내용에서 나와 재지 않아도 되므로 라이브러리를 쓰지 않는다.
 */
import { useContext, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { vars } from 'nativewind'
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context'
import { cubicBezier, useReducedMotion } from 'react-native-reanimated'

import { screenCornerRadius } from '@maple-routine/core/native/screen-corners'

import { DemoStage } from '../../../lib/demo-stage'
import { AnimatedView } from '../../../lib/nativewind-interop'
import { useScreenLayout } from '../../../lib/screen-layout'
import { TutorialScroller, type ScrollerRef } from '../../../lib/tutorial-anchor-registry'
import { useThemeAppearance } from '../../../theme/context'
import { buildSheetScopeVariables } from '../../../theme/theme-vars'
import type { BottomSheetProps } from './BottomSheet'
import { SHEET_RADIUS, SHEET_SIDE_GAP_PX, sheetShape } from './bottom-sheet-drag'
import { SheetFooterInset } from './sheet-footer-inset'
import { HANDLE_HEIGHT, sheetMaxWidthPx } from './sheet-metrics'

const RISE_MS = '260ms'

const FADE_IN = {
  animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
  animationDuration: RISE_MS,
  animationTimingFunction: 'ease-out',
} as const

export function StillSheet(props: Omit<BottomSheetProps, 'onClose'>): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const insets = useSafeAreaInsets()
  const frame = useSafeAreaFrame()
  const layout = useScreenLayout()
  const { railWidthPx, edgeGapPx } = layout
  const scroller: ScrollerRef = useRef(null)
  const [screenRadius] = useState(() => screenCornerRadius())
  const reducedMotion = useReducedMotion()
  // 열린 시트의 값이 바뀔 때마다 다시 올라오지 않도록 처음 값을 든다.
  const stageRises = useContext(DemoStage)?.rises === true
  const [rises] = useState(stageRises && !reducedMotion)

  const scope = buildSheetScopeVariables(definition)
  const { bottomGap, bottomRadius, bottomPadding, contentPadding, buttonGap } = sheetShape(screenRadius, insets.bottom)
  const sideGap = Math.max(SHEET_SIDE_GAP_PX, (frame.width - railWidthPx - sheetMaxWidthPx(layout)) / 2)

  return (
    <View testID={props.testId} accessibilityLabel={props.label} style={StyleSheet.absoluteFill}>
      <AnimatedView style={[StyleSheet.absoluteFill, { backgroundColor: definition.scrim }, rises && FADE_IN]} />
      <AnimatedView
        style={[
          {
            position: 'absolute',
            left: sideGap,
            right: sideGap + railWidthPx,
            bottom: bottomGap,
            maxHeight: frame.height - insets.top - edgeGapPx - bottomGap,
            minHeight: props.minHeightRatio === undefined ? undefined : frame.height * props.minHeightRatio,
            overflow: 'hidden',
            backgroundColor: scope['--color-bg'],
            borderTopLeftRadius: SHEET_RADIUS,
            borderTopRightRadius: SHEET_RADIUS,
            borderBottomLeftRadius: bottomRadius,
            borderBottomRightRadius: bottomRadius,
          },
          rises && {
            animationName: { from: { transform: [{ translateY: frame.height * 0.6 }] }, to: { transform: [{ translateY: 0 }] } },
            animationDuration: RISE_MS,
            animationTimingFunction: cubicBezier(0.22, 1, 0.36, 1),
          },
        ]}
      >
        <View className="items-center justify-center" style={{ height: HANDLE_HEIGHT }}>
          <View style={{ height: 5, width: 36, borderRadius: 2.5, backgroundColor: definition.textDisabled }} />
        </View>
        <View className="px-4 pb-2" style={vars(scope)}>
          {props.header}
        </View>
        <ScrollView
          ref={scroller}
          style={{ flexGrow: 1, flexShrink: 1 }}
          contentContainerStyle={{ paddingBottom: props.footer === undefined ? contentPadding : 0 }}
        >
          <View style={vars(scope)}>
            <TutorialScroller value={scroller}>{props.children}</TutorialScroller>
          </View>
        </ScrollView>
        {props.footer !== undefined && (
          <View className="px-4 pt-3" style={{ paddingBottom: bottomPadding }}>
            <SheetFooterInset.Provider value={buttonGap}>
              <View style={vars(scope)}>{props.footer}</View>
            </SheetFooterInset.Provider>
          </View>
        )}
      </AnimatedView>
    </View>
  )
}
