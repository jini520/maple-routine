/**
 * 바텀시트 organism 의 브라우저 판. 앱의 시트 라이브러리 층 자리에, 가장 가까운 자리 잡은 상자(카드의 장면 상자)를 덮는 층을 깔고 열린
 * 시트를 그 바닥에 세운다. 끌기 · 단계 흐림 · 스크롤 끝 페이드는 움직이거나 굴려야 보이는 것이라 그리지 않는다.
 *
 * 시트의 아래 모양은 앱과 같은 `sheetShape` 로 정한다. 브라우저에는 화면 모서리 반경과 하단 인셋이 없어 반경은 모름(`null`), 인셋은 0 이다.
 * 머리 · 바닥 줄은 흐름 안에 세우고 그 사이만 구른다. 앱이 스크롤 여백으로 비우는 자리와 같은 곳이다
 */
import { useContext, type CSSProperties } from 'react'

import type { BottomSheet as AppBottomSheet } from '../../../src/components/organisms/BottomSheet/BottomSheet'
import type { SheetActionButton as AppSheetActionButton } from '../../../src/components/organisms/BottomSheet/SheetActionButton'
import { SHEET_RADIUS, SHEET_SIDE_GAP_PX, sheetShape } from '../../../src/components/organisms/BottomSheet/bottom-sheet-drag'
import { FOOTER_INSET, SheetFooterInset } from '../../../src/components/organisms/BottomSheet/sheet-footer-inset'
import { HANDLE_HEIGHT, sheetMaxWidthPx } from '../../../src/components/organisms/BottomSheet/sheet-metrics'
import { buildSheetScopeVariables } from '../../../src/theme/theme-vars'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { Spinner } from '../atoms/Spinner'
import { Text } from '../atoms/Text'

export { SheetFooterInset }

/** 브라우저의 시트 아래 모양. 화면 반경을 모르고 하단 인셋이 0 이다 */
const SHAPE = sheetShape(null, 0)

/**
 * 장면 상자 바닥에 떠 있는 열린 시트와 그 뒤의 스크림. 스크림을 누르면 `onClose` 를 부른다
 * @example <BottomSheet label="수입 기록" onClose={close} header={제목} footer={<SheetActionButton label="저장" onPress={save} />}>{내용}</BottomSheet>
 */
export function BottomSheet(props: Parameters<typeof AppBottomSheet>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const layout = useDesignLayout()
  const sheetScope = buildSheetScopeVariables(definition)
  const sheetSurface = sheetScope['--color-bg']
  const { bottomGap, bottomRadius, bottomPadding, contentPadding, buttonGap } = SHAPE
  const hasHeader = props.header !== undefined
  const hasFooter = props.footer !== undefined

  const sheet: CSSProperties = {
    ...(sheetScope as CSSProperties),
    position: 'absolute',
    left: SHEET_SIDE_GAP_PX,
    right: SHEET_SIDE_GAP_PX,
    bottom: bottomGap,
    // 왼쪽 · 오른쪽을 둘 다 준 절대 배치에 최대 폭과 양쪽 자동 여백을 주면 넓은 상자에서 가운데에 선다
    maxWidth: sheetMaxWidthPx(layout),
    marginLeft: 'auto',
    marginRight: 'auto',
    // 상단 안전영역이 없어 장면 상자 위 끝이 상한이다
    maxHeight: `calc(100% - ${bottomGap}px)`,
    minHeight: props.minHeightRatio === undefined ? undefined : `${props.minHeightRatio * 100}%`,
    overflow: 'hidden',
    backgroundColor: sheetSurface,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    borderBottomLeftRadius: bottomRadius,
    borderBottomRightRadius: bottomRadius,
  }

  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Pressable role="button" aria-label="닫기" onPress={props.onClose} className="flex-1" style={{ backgroundColor: definition.scrim }} />
      <View aria-label={props.label} style={sheet}>
        <View
          aria-hidden
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: HANDLE_HEIGHT, alignItems: 'center', justifyContent: 'center', zIndex: 1 }}
        >
          <View testID="bottom-sheet-handle" style={{ height: 5, width: 36, borderRadius: 2.5, backgroundColor: definition.textDisabled }} />
        </View>

        {hasHeader && (
          <View testID="bottom-sheet-header" style={{ paddingTop: HANDLE_HEIGHT, paddingHorizontal: 16, paddingBottom: 8 }}>
            {props.header}
          </View>
        )}

        <View
          testID={props.testId}
          style={{
            flexGrow: 1,
            flexShrink: 1,
            overflowY: 'auto',
            paddingTop: hasHeader ? 0 : HANDLE_HEIGHT + 8,
            paddingBottom: hasFooter ? 0 : contentPadding,
          }}
        >
          {props.children}
        </View>

        {hasFooter && (
          <View
            testID="bottom-sheet-footer"
            style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: bottomPadding }}
          >
            <SheetFooterInset.Provider value={buttonGap}>{props.footer}</SheetFooterInset.Provider>
          </View>
        )}
      </View>
    </View>
  )
}

/** 앱의 끌리지 않는 시트. 이 판의 시트가 이미 끌리지 않고 그 자리에 서서 같은 그림이다 */
export const StillSheet = BottomSheet

/**
 * 바텀시트 바닥 줄의 주 버튼. 시트 아래 곡률에 맞춘 알약이다. `busy` 면 글자를 가리고 그 자리에 스피너를 그린다
 * @example <SheetActionButton label="저장" disabled={!canSave} busy={saving} onPress={save} />
 */
export function SheetActionButton(props: Parameters<typeof AppSheetActionButton>[0]): React.JSX.Element {
  const gap = useContext(SheetFooterInset)
  const busy = props.busy === true
  /** 색을 고르는 값. 기다리는 버튼은 누를 수 없어도 누를 수 있을 때의 색이다 */
  const enabled = busy || props.disabled !== true
  return (
    <Pressable
      role="button"
      aria-label={props.label}
      aria-busy={busy}
      disabled={!enabled || busy}
      testID={props.testID}
      onPress={props.onPress}
      style={{ height: 52, borderRadius: 26, marginHorizontal: gap - FOOTER_INSET }}
      className={`items-center justify-center ${enabled ? 'bg-primary' : 'bg-surface-2'}`}
    >
      <Text className={`text-base font-bold ${enabled ? 'text-on-primary' : 'text-text-disabled'} ${busy ? 'opacity-0' : ''}`}>{props.label}</Text>
      {busy && (
        <View testID="sheet-action-busy" className="absolute inset-0 items-center justify-center">
          <Spinner size={16} className="text-on-primary" inButton />
        </View>
      )}
    </Pressable>
  )
}
