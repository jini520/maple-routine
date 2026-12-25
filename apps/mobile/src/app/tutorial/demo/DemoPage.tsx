import type { ReactNode } from 'react'
import { View } from 'react-native'
import { PortalProvider } from '@gorhom/portal'

import { useBarOrderStore } from '@maple-routine/core/features/bar-order/store'
import { BAR_GROUPS, groupOfPage, visibleSubs } from '@maple-routine/core/navigation/bar-groups'

import { BarPreview } from '../../../components/organisms/BottomBar/BarPreview'
import { useBarBottomEdge } from '../../../hooks/useBarBottomEdge'
import { resolveBottomBarMetrics, resolveRailBarMetrics } from '../../../lib/bottom-bar-metrics'
import { useScreenLayout } from '../../../lib/screen-layout'
import type { TabRouteName } from '../../../navigation/routes'

interface DemoBarProps {
  page: TabRouteName
  /** 하위 페이지에서 ← 를 눌러 그룹 행으로 돌아간 모양인가 */
  root?: boolean
}

/**
 * 하단바가 있는 페이지. 페이지가 `BottomBarOverlay` 로 내보낸 그림이 하단바 위에 온다.
 *
 * @example <DemoPage page="Profit"><BossProfitView … /></DemoPage>
 */
export function DemoPage({ children, ...bar }: DemoBarProps & { children: ReactNode }): React.JSX.Element {
  return (
    <PortalProvider>
      {children}
      <DemoBar {...bar} />
    </PortalProvider>
  )
}

/** 앱의 하단바와 같은 위치에 서는, 사용자가 정한 탭 순서의 하단바 */
function DemoBar({ page, root = false }: DemoBarProps): React.JSX.Element {
  const layout = useScreenLayout()
  const edge = useBarBottomEdge()
  const order = useBarOrderStore((state) => state.order)
  const subs = root ? [] : visibleSubs({ page, lastSub: {}, order })
  const items =
    subs.length > 0
      ? subs.map((sub) => ({ id: sub.page, label: sub.label }))
      : order.groups.map((id) => ({ id, label: BAR_GROUPS.find((group) => group.id === id)!.label }))
  const activeId = subs.length > 0 ? page : groupOfPage(page).id
  const bar = { testID: 'tutorial-demo-bar', items, hasBack: subs.length > 0, activeIndex: items.findIndex(({ id }) => id === activeId) }

  if (layout.kind === 'side-rail') {
    const { leftPx, topPx, heightPx } = resolveRailBarMetrics({ layout, bottomSafeAreaPx: edge.bottomSafeAreaPx, itemCount: BAR_GROUPS.length })
    return (
      <View style={{ position: 'absolute', left: leftPx, top: topPx }}>
        <BarPreview {...bar} vertical lengthPx={heightPx} />
      </View>
    )
  }
  const { widthPx, sideMarginPx, liftPx } = resolveBottomBarMetrics(layout.contentWidthPx, edge)
  return (
    <View style={{ position: 'absolute', left: sideMarginPx, bottom: edge.bottomSafeAreaPx + liftPx }}>
      <BarPreview {...bar} lengthPx={widthPx} />
    </View>
  )
}
