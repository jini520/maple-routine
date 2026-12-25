/**
 * 하단 바 organism 의 브라우저 판. 앱의 안드로이드 바를 누르지 않은 한 장면으로 그린다. iOS 의 유리와 렌즈는 웹 구현이 없고, iOS 칸 그림인
 * SF Symbols 는 라이선스가 Apple 플랫폼 밖에서 쓰는 것을 막는다
 *
 * 행 · 칸 자리 · 색 · 아이콘은 앱의 계산과 표를 가져다 쓰고, 기기 값은 `design-system/device.ts` 의 기기다. 바 순서는 저장소를 읽지 않아
 * 표 그대로의 순서다. 앱이 바 위에 다는 층(포털)은 탭 화면 셸이 바 뒤에 깐 상자로 내보내고, 셸이 없으면 장면 상자를 덮는 층으로 그린다.
 * 누르는 동안만 보이는 렌즈는 그리지 않는다
 */
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { BAR_GROUPS, DEFAULT_BAR_ORDER } from '@maple-routine/core/navigation/bar-groups'

import type { LensCanvasProps } from '../../../src/components/organisms/BottomBar/BarLens'
import type {
  BarBackGlyph as AppBarBackGlyph,
  BarGlyphProps,
  BarIcon as AppBarIcon,
} from '../../../src/components/organisms/BottomBar/BarGlyph'
import type { BarPreviewProps } from '../../../src/components/organisms/BottomBar/BarPreview'
import type { BottomBarOverlay as AppBottomBarOverlay } from '../../../src/components/organisms/BottomBar/BottomBarOverlay'
import type { BottomBarProps } from '../../../src/components/organisms/BottomBar/bar-types'
import { resolveBarColors } from '../../../src/components/organisms/BottomBar/bar-colors'
import { activeFill, ICON_STROKE, ICONS } from '../../../src/components/organisms/BottomBar/bar-icons'
import { rowsOf, shownOf } from '../../../src/components/organisms/BottomBar/bar-rows'
import { PLATE_SHADOW } from '../../../src/components/organisms/BottomBar/bar-shape'
import { barSymbol } from '../../../src/components/organisms/BottomBar/bar-symbol.android'
import {
  BACK_CIRCLE,
  BAR_HEIGHT,
  BAR_PADDING,
  PILL_HEIGHT,
  resolveBarRowLayout,
  resolveBottomBarMetrics,
} from '../../../src/lib/bottom-bar-metrics'
import { FLOATING_PLATE_SHADOW } from '../../../src/lib/theme/floating-plate'
import { DESIGN_BAR_EDGE, DESIGN_SCREEN_LAYOUT } from '../../device'
import { View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { ArrowLeftIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

/** 바 판과 ← 판. 페이지와는 그림자로 가른다 */
function usePlate(): { colors: ReturnType<typeof resolveBarColors>; plate: CSSProperties } {
  const { definition } = useThemeAppearance()
  const colors = resolveBarColors(definition)
  return {
    colors,
    plate: { borderRadius: 999, backgroundColor: colors.bar, boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW) },
  }
}

export function BarGlyph({ id, label, active, accent, muted }: BarGlyphProps): React.JSX.Element {
  const Icon = ICONS[id]
  const color = active ? accent : muted
  return (
    <View className="items-center gap-[3px]">
      {barSymbol(id, color) ?? (
        <Icon className="h-[25px] w-[25px]" color={color} fill={activeFill(Icon, active, accent)} strokeWidth={ICON_STROKE} />
      )}
      <Text numberOfLines={1} style={{ color }} className="text-10 font-semibold tracking-[-0.01em]">
        {label}
      </Text>
    </View>
  )
}

export function BarBackGlyph(props: Parameters<typeof AppBarBackGlyph>[0]): React.JSX.Element {
  return <ArrowLeftIcon className="h-[25px] w-[25px]" color={props.color} strokeWidth={ICON_STROKE} />
}

export function BarIcon(props: Parameters<typeof AppBarIcon>[0]): React.JSX.Element {
  const Icon = ICONS[props.id]
  return <Icon className={props.className} color={props.color} strokeWidth={props.strokeWidth} />
}

export function BarPreview(props: BarPreviewProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { colors, plate } = usePlate()
  const row = resolveBarRowLayout({ fullLengthPx: props.lengthPx, groupSlots: BAR_GROUPS.length, sub: props.hasBack, paddingPx: BAR_PADDING })

  return (
    <View testID={props.testID} style={{ width: props.lengthPx, height: BAR_HEIGHT }}>
      {props.hasBack ? (
        <View
          className="items-center justify-center"
          style={{ ...plate, position: 'absolute', left: 0, top: (BAR_HEIGHT - BACK_CIRCLE) / 2, width: BACK_CIRCLE, height: BACK_CIRCLE }}
        >
          <BarBackGlyph color={colors.muted} />
        </View>
      ) : null}
      <View style={{ ...plate, position: 'absolute', left: row.offsetPx, top: 0, width: row.lengthPx, height: BAR_HEIGHT }}>
        <View
          style={{
            position: 'absolute',
            top: BAR_PADDING,
            left: BAR_PADDING,
            width: row.pillLengthPx,
            height: PILL_HEIGHT,
            borderRadius: 999,
            backgroundColor: colors.pill,
            boxShadow: boxShadowOf(definition.shadowColor, PLATE_SHADOW),
          }}
        />
        {props.items.map((item, index) => (
          <View
            key={item.id}
            className="items-center justify-center"
            style={{
              position: 'absolute',
              top: BAR_PADDING,
              left: row.firstCenterPx + index * row.spacingPx - row.pillLengthPx / 2,
              width: row.pillLengthPx,
              height: PILL_HEIGHT,
            }}
          >
            <BarGlyph id={item.id} label={item.label} active={index === 0} accent={colors.accent} muted={colors.muted} />
          </View>
        ))}
      </View>
    </View>
  )
}

/**
 * 화면 아래 줄에 뜬 바. 장면 상자의 아래 끝에 서고, `page` 의 행과 칸을 고른 모습이다. 하위 행이면 ← 원이 바 앞에 따로 선다
 * @example <BottomBar page={page} pageBelow={null} navigation={NAVIGATION} />
 */
export function BottomBar(props: BottomBarProps): React.JSX.Element {
  const { colors, plate } = usePlate()
  const rows = rowsOf(DEFAULT_BAR_ORDER)
  const shown = shownOf(props.page, rows, DEFAULT_BAR_ORDER)
  const row = rows.find((candidate) => candidate.key === shown.row) ?? rows[0]
  const sub = row.key !== 'group'
  const metrics = resolveBottomBarMetrics(DESIGN_SCREEN_LAYOUT.contentWidthPx, DESIGN_BAR_EDGE)
  const layout = resolveBarRowLayout({ fullLengthPx: metrics.widthPx, groupSlots: BAR_GROUPS.length, sub, paddingPx: BAR_PADDING })

  return (
    <View
      testID="bottom-bar"
      style={{ position: 'absolute', left: 0, right: 0, bottom: DESIGN_BAR_EDGE.bottomSafeAreaPx + metrics.liftPx, height: BAR_HEIGHT }}
    >
      <View testID="bar-content" style={{ position: 'absolute', left: metrics.sideMarginPx, width: metrics.widthPx, top: 0, height: BAR_HEIGHT }}>
        {sub ? (
          <View
            testID="bar-back"
            className="items-center justify-center"
            style={{ ...plate, position: 'absolute', left: 0, top: (BAR_HEIGHT - BACK_CIRCLE) / 2, width: BACK_CIRCLE, height: BACK_CIRCLE }}
          >
            <BarBackGlyph color={colors.muted} />
          </View>
        ) : null}
        <View
          testID={sub ? 'bar-sub-plate' : 'bar-plate'}
          style={{ ...plate, position: 'absolute', left: layout.offsetPx, width: layout.lengthPx, top: 0, height: BAR_HEIGHT }}
        />
        <View testID={`bar-row-${row.key}`} style={{ position: 'absolute', left: layout.offsetPx, width: layout.lengthPx, top: 0, height: BAR_HEIGHT }}>
          {row.items.map((item, index) => (
            <View
              key={item.key}
              testID={`bar-${sub ? 'sub' : 'group'}-${item.key}`}
              data-tutorial={item.key === 'Inventory' ? 'menu-inventory' : undefined}
              className="items-center justify-center"
              style={{
                position: 'absolute',
                left: layout.firstCenterPx + index * layout.spacingPx - layout.pillLengthPx / 2,
                top: BAR_PADDING,
                width: layout.pillLengthPx,
                height: PILL_HEIGHT,
              }}
            >
              <BarGlyph id={item.key} label={item.label} active={index === shown.active} accent={colors.accent} muted={colors.muted} />
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

/**
 * 바 위 층을 그릴 상자. 탭 화면 셸이 하단 바 뒤에 상자를 깔고 화면을 이 값으로 감싼다. 화면 안에서 그린 층은 뒤에 그리는 바 아래에
 * 깔려서, 앱처럼 화면 밖 상자로 내보내야 바를 덮는다
 */
export const BottomBarOverlayTarget = createContext<HTMLElement | null>(null)

/** 감싼 그림을 바 위 층에 그리는 래퍼. 바 위 층 상자가 있으면 그리로 내보내고, 없으면 가장 가까운 자리 잡은 상자(카드의 장면 상자)를 덮는 층을 깐다 */
export function BottomBarOverlay(props: Parameters<typeof AppBottomBarOverlay>[0]): React.JSX.Element {
  const target = useContext(BottomBarOverlayTarget)
  const layer = <View className="absolute inset-0">{props.children}</View>
  return target === null ? layer : createPortal(layer, target)
}

/** 바 위 층의 호스트. 브라우저 판은 래퍼가 그 자리에 층을 깔아서 자식만 그대로 그린다 */
export function BottomBarOverlayHost(props: { children?: ReactNode }): React.JSX.Element {
  return <>{props.children}</>
}

/** 누르는 동안 알약 자리에 뜨는 렌즈. 멈춘 장면에는 보이지 않아 그리지 않는다 */
export const LensCanvas: (props: LensCanvasProps) => null = () => null
