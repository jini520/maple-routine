/**
 * 장면을 짜는 조각. 탭 화면의 셸(배경 그림 · 하단 바) · 하위 페이지의 셸(배경 그림)과, 스크롤 셸을 정한 자리까지 굴려 둔 장면을 만든다
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import type { TabRouteName } from '@maple-routine/core/navigation/route-names'

import type { BarNavigation } from '../../src/components/organisms/BottomBar/bar-types'
import { resolveBottomBarSpace } from '../../src/lib/bottom-bar-metrics'
import { resolveFabPlacement, type FabPlacement } from '../../src/lib/fab-metrics'
import { DESIGN_BAR_EDGE, DESIGN_BOTTOM_SAFE_AREA_PX, useDesignLayout } from '../device'
import { FabPlacementContext } from '../parts/molecules/Fab'
import { BottomBar, BottomBarOverlayTarget } from '../parts/organisms/BottomBar'
import { ScreenBackdrop } from '../parts/templates/ThemeBackdrop'

const NAVIGATION: BarNavigation = { openLayer: () => undefined, goBack: () => undefined }

/** 탭 화면의 떠 있는 원 자리. 앱의 `useFabPlacement` 처럼 하단 바가 먹는 높이 위로 띄운다 */
function useTabFabPlacement(): FabPlacement {
  const layout = useDesignLayout()
  return resolveFabPlacement({
    layout,
    bottomSafeAreaPx: DESIGN_BOTTOM_SAFE_AREA_PX,
    barSpacePx: resolveBottomBarSpace(layout, DESIGN_BAR_EDGE).spacePx,
  })
}

/** 세로 줄 상자의 자식은 최소 높이가 내용 높이라 틀(844)보다 길어진다. 0 으로 풀어야 스크롤 셸이 틀 안에 갇혀 굴러간다 */
const FIT_FRAME = { minHeight: 0 } as const

/**
 * 탭 화면 하나. 화면이 들고 다니는 배경 그림 위에 화면을 놓고, 아래에 그 탭을 고른 하단 바를 띄운다. 화면이 바 위 층에 그리는 것(＋)은 바
 * 뒤의 상자로 내보낸다. `overlay` 는 하단 바까지 덮는 창이다
 * @example <TabScreen page="Today" overlay={<TodayLoadingModal loading={{ done: 2, total: 6 }} />}><TodayScreen /></TabScreen>
 */
export function TabScreen({
  page,
  overlay,
  children,
}: {
  readonly page: TabRouteName
  readonly overlay?: ReactNode
  readonly children: ReactNode
}): React.JSX.Element {
  const fabPlacement = useTabFabPlacement()
  const [barOverlay, setBarOverlay] = useState<HTMLDivElement | null>(null)
  return (
    <div className="relative flex flex-1 flex-col" style={FIT_FRAME}>
      <BottomBarOverlayTarget.Provider value={barOverlay}>
        <FabPlacementContext.Provider value={fabPlacement}>
          <ScreenBackdrop>{children}</ScreenBackdrop>
        </FabPlacementContext.Provider>
      </BottomBarOverlayTarget.Provider>
      <BottomBar page={page} pageBelow={null} navigation={NAVIGATION} />
      {/* 비어 있어도 화면 전체를 덮는 상자라 누르는 것을 받지 않는다. 장면은 멈춘 한 장이다 */}
      <div ref={setBarOverlay} className="pointer-events-none absolute inset-0" />
      {overlay}
    </div>
  )
}

/**
 * 하위 페이지 하나. 앱의 루트 스택처럼 하단 바 없이 화면이 들고 다니는 배경 그림 위에 화면을 놓는다
 * @example <StackScreen><ContentManageScreen scene={MANAGE} /></StackScreen>
 */
export function StackScreen({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return (
    <div className="relative flex flex-1 flex-col" style={FIT_FRAME}>
      <ScreenBackdrop>{children}</ScreenBackdrop>
    </div>
  )
}

/** 스크롤 셸을 굴려 둘 자리. 숫자는 위 끝에서 굴린 거리(px)이고, `testID` 는 그 부품이 위 끝에서 `offset` 만큼 내려와 서게 굴린다 */
export type ScrollPosition = 'top' | 'bottom' | number | { readonly testID: string; readonly offset: number }

function scrollTarget(scroller: HTMLElement, position: ScrollPosition): number {
  if (position === 'top') return 0
  if (typeof position === 'number') return position
  if (position === 'bottom') return scroller.scrollHeight - scroller.clientHeight
  const target = scroller.querySelector<HTMLElement>(`[data-testid="${position.testID}"]`)
  if (target === null) return 0
  return target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - position.offset
}

/**
 * 안의 스크롤 셸(`screen-scroll`)을 `position` 까지 굴린 장면. 그림이 늦게 와 내용 높이가 바뀌면 다시 굴린다. HTML 로만 그리는 node 에서는
 * 굴리지 않는다
 * @example <ScrollAt position="bottom"><TodayScreen /></ScrollAt>
 */
export function ScrollAt({ position, children }: { readonly position: ScrollPosition; readonly children: ReactNode }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const scroller = ref.current?.querySelector<HTMLElement>('[data-testid="screen-scroll"]')
    const content = scroller?.firstElementChild
    if (scroller === null || scroller === undefined || content === null || content === undefined) return undefined
    const apply = (): void => {
      scroller.scrollTop = scrollTarget(scroller, position)
    }
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(content)
    return () => observer.disconnect()
  }, [position])
  return (
    <div ref={ref} className="flex flex-1 flex-col" style={FIT_FRAME}>
      {children}
    </div>
  )
}
