/**
 * 앱을 열기 전 화면의 셸 template 의 브라우저 판. 넘치면 굴러가는 상자에 뒤로가기 머리 줄과 바닥에 고정된 액션 바를 단다. 하단 여백은
 * 그리는 기기의 값을 앱의 계산에 넣어 구하고, 액션 바가 덮는 높이는 앱처럼 그려진 바를 재서 비운다
 */
import { useCallback, useState } from 'react'

import type { EntryScroll as AppEntryScroll } from '../../../src/components/templates/EntryScroll/EntryScroll'
import { resolveScreenBottomInset } from '../../../src/components/templates/ScreenScroll/bottom-inset'
import { DESIGN_BOTTOM_SAFE_AREA_PX, DESIGN_INSETS, DESIGN_PLATFORM, useDesignLayout } from '../../device'
import { View, joinClass } from '../../native'
import { BackButton } from '../molecules/BackButton'
import { PageHeader, PageHeaderTitleRow } from './PageHeader'

type EntryScrollProps = Parameters<typeof AppEntryScroll>[0]

export function EntryScroll({ center, onBack, headerTrailing, footer, children }: EntryScrollProps): React.JSX.Element {
  const layout = useDesignLayout()
  const railStyle = layout.railWidthPx === 0 ? undefined : { marginRight: layout.railWidthPx }
  const bare = footer === undefined && onBack === undefined
  const bodyPadding =
    layout.bodyInsetPx === 0 || center === true ? null : { paddingLeft: 16 + layout.bodyInsetPx, paddingRight: 16 + layout.bodyInsetPx }
  const bottom = resolveScreenBottomInset({
    hasTabBar: false,
    insetBottomPx: DESIGN_INSETS.bottom,
    bottomSafeAreaPx: DESIGN_BOTTOM_SAFE_AREA_PX,
    barSpacePx: 0,
    platform: DESIGN_PLATFORM,
    edgeGapPx: layout.edgeGapPx,
  })
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)
  // 바의 높이는 내용이 정해서 재야 한다. DOM 상자는 RN 의 `onLayout` 이 없어 바에 ref 를 달고 크기가 바뀔 때마다 잰다
  const measureBar = useCallback((node: HTMLDivElement | null) => {
    if (node === null) return
    const observer = new ResizeObserver(() => setActionBarHeightPx(node.offsetHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const scroller = (
    <View
      testID="entry-scroll"
      className="flex-1"
      style={{
        marginTop: onBack === undefined ? DESIGN_INSETS.top + layout.edgeGapPx : 0,
        marginBottom: footer === undefined ? bottom.portBottomPx : 0,
        ...(bare ? railStyle : null),
        // 앱의 세로 ScrollView 처럼 세로로만 굴린다.
        overflowX: 'hidden',
        overflowY: 'auto',
      }}
    >
      <View
        className={center === true ? 'items-center justify-center px-4' : onBack === undefined ? 'px-4 pt-8 pb-4' : 'px-4 pt-4 pb-4'}
        style={{ flexGrow: 1, paddingBottom: footer === undefined ? bottom.contentBottomPx : actionBarHeightPx, ...bodyPadding }}
      >
        {children}
      </View>
    </View>
  )

  if (bare) return scroller

  return (
    <View className="flex-1" style={railStyle}>
      {onBack !== undefined && (
        <View style={{ paddingHorizontal: layout.bodyInsetPx }}>
          <PageHeader>
            <PageHeaderTitleRow className="justify-between gap-2">
              <BackButton onPress={onBack} />
              {headerTrailing !== undefined && <View className="-my-1">{headerTrailing}</View>}
            </PageHeaderTitleRow>
          </PageHeader>
        </View>
      )}
      {scroller}
      {footer !== undefined && (
        <div
          ref={measureBar}
          data-testid="entry-action-bar"
          className={joinClass('rn-view', 'absolute inset-x-0 bottom-0 bg-bg px-4 pt-3')}
          style={{ paddingBottom: DESIGN_BOTTOM_SAFE_AREA_PX + 12 + layout.edgeGapPx, ...bodyPadding }}
        >
          {footer}
        </div>
      )}
    </View>
  )
}
