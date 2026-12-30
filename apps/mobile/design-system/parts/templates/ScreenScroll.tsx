/**
 * 화면 스크롤 셸 template 의 브라우저 판. 넘치면 굴러가는 상자이고, 하단 여백과 안전영역 페이드는 그리는 기기의 값을 앱의 계산에 넣어
 * 구한다. 페이드는 RN 마스크 대신 CSS `mask-image` 로 깎는다. 당겨서 새로고침 · 키보드 · 스크롤 알림은 멈춘 장면에 보이지 않아 받기만 한다
 */
import type { ScreenScrollProps } from '../../../src/components/templates/ScreenScroll/ScreenScroll'
import { resolveScreenBottomInset } from '../../../src/components/templates/ScreenScroll/bottom-inset'
import {
  FADE_MASK_LOCATIONS,
  FADE_MASK_OPAQUE,
  fadeMaskColors,
  resolveSafeAreaFade,
  type SafeAreaFade,
} from '../../../src/components/templates/ScreenScroll/safe-area-fade'
import { resolveBottomBarSpace } from '../../../src/lib/bottom-bar-metrics'
import {
  DESIGN_BAR_EDGE,
  DESIGN_BOTTOM_SAFE_AREA_PX,
  DESIGN_INSETS,
  DESIGN_PLATFORM,
  DESIGN_TOP_SAFE_AREA_PX,
  useDesignLayout,
} from '../../device'
import { View } from '../../native'

const FADE_IN_COLORS = fadeMaskColors('in')
const FADE_OUT_COLORS = fadeMaskColors('out')

/** 위아래 페이드 구간을 앱 마스크와 같은 정지점으로 깎는 마스크 그림. 화면 끝이 알파 0 이고 구간 밖은 불투명하다 */
function fadeMask(fade: SafeAreaFade): string {
  const top = fade.topPx === 0 ? [] : FADE_IN_COLORS.map((color, index) => `${color} ${FADE_MASK_LOCATIONS[index] * fade.topPx}px`)
  const bottom =
    fade.bottomPx === 0
      ? []
      : FADE_OUT_COLORS.map((color, index) => `${color} calc(100% - ${(1 - FADE_MASK_LOCATIONS[index]) * fade.bottomPx}px)`)
  const opaque = [`${FADE_MASK_OPAQUE} ${fade.topPx}px`, `${FADE_MASK_OPAQUE} calc(100% - ${fade.bottomPx}px)`]
  return `linear-gradient(to bottom, ${[...top, ...opaque, ...bottom].join(', ')})`
}

export function ScreenScroll({ children, header, hasTabBar = true }: ScreenScrollProps): React.JSX.Element {
  const layout = useDesignLayout()
  const bar = resolveBottomBarSpace(layout, DESIGN_BAR_EDGE)
  const bottom = resolveScreenBottomInset({
    hasTabBar,
    insetBottomPx: DESIGN_INSETS.bottom,
    bottomSafeAreaPx: DESIGN_BOTTOM_SAFE_AREA_PX,
    barSpacePx: bar.spacePx,
    platform: DESIGN_PLATFORM,
    edgeGapPx: layout.edgeGapPx,
  })
  const fade = resolveSafeAreaFade({
    hasTabBar,
    topSafeAreaPx: DESIGN_TOP_SAFE_AREA_PX,
    bottomSafeAreaPx: DESIGN_BOTTOM_SAFE_AREA_PX,
    barHeightPx: bar.heightPx,
    barLiftPx: bar.liftPx,
    portBottomPx: bottom.portBottomPx,
    edgeGapPx: layout.edgeGapPx,
  })
  const port = {
    marginBottom: bottom.portBottomPx,
    ...(layout.railWidthPx === 0 ? null : { marginRight: layout.railWidthPx }),
  }

  const scroller = (
    // 앱의 세로 ScrollView 처럼 세로로만 굴린다. 가로로 넘친 그림 · 측정 글자가 있어도 화면이 옆으로 밀리지 않는다.
    <View testID="screen-scroll" className="flex-1" style={{ ...port, overflowX: 'hidden', overflowY: 'auto' }}>
      <View className="gap-2" style={{ paddingBottom: bottom.contentBottomPx, paddingLeft: layout.bodyInsetPx, paddingRight: layout.bodyInsetPx }}>
        {header}
        {children}
      </View>
    </View>
  )

  if (fade.topPx === 0 && fade.bottomPx === 0) return <View className="flex-1">{scroller}</View>

  const mask = fadeMask(fade)
  return (
    <View testID="screen-fade" className="flex-1" style={{ maskImage: mask, WebkitMaskImage: mask }}>
      {scroller}
    </View>
  )
}
