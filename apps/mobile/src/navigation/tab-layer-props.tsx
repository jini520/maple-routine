/**
 * 층 안의 탭 내비게이터 셋이 공유하는 props.
 *
 * 파일이 따로인 이유는 테마 배경 이미지다. 이 상수가 `screenLayout` 을 들어야 하는데 그것을 `LayerStack.tsx` 에
 * 두면 컴포넌트만 내보내는 파일 규칙이 깨져 fast refresh 가 죽는다. 값이 한 곳에 있어야 셋이
 * 갈라지지 않으므로 파일을 가른다.
 */
import type { ReactNode } from 'react'

import { ScreenBackdrop } from '../components/templates/ThemeBackdrop/ScreenBackdrop'
import { ScreenLayoutProvider } from '../lib/screen-layout'
import { PageVisitBoundary, type PageVisitNavigation } from './PageVisitBoundary'
import { ScreenQuerySubscription } from './ScreenQuerySubscription'

/**
 * `backBehavior="none"` 이다. `"history"` 는 모든 탭 전환을 쌓는다. 층을 오르내리는 일은 바깥
 * 스택이 진다. 바는 이 내비게이터들이 그리지 않는다(`tabBar` 가 아무것도 안 낸다).
 *
 * `screenLayout` 이 여기 있어야 하는 이유는 배경 이미지가 가장 안쪽 불투명 화면에 붙어야 하기
 * 때문이다. 안드로이드는 화면을 불투명하게 칠하고 배경 이미지를 화면마다 들려 보내는데, 그 불투명
 * 배경은 `NavigationContainer` 테마라 모든 내비게이터에 걸리고 배경 이미지는 `screenLayout` 을 준
 * 내비게이터에만 걸린다. 층 스택에만 두면 이 탭들이 자기 화면을 칠하면서 그 배경 이미지를 덮는다.
 *
 * iOS 에서는 `ScreenBackdrop` 이 자식을 그대로 통과시켜 뷰가 안 는다.
 */
/** `screenLayout` 이 받는 화면 내비게이션 가운데 포커스 · 상태 · 전환을 묻고 듣는 부분. */
type ScreenNavigation = React.ComponentProps<typeof ScreenQuerySubscription>['navigation'] & PageVisitNavigation

export const TAB_LAYER_PROPS = {
  backBehavior: 'none',
  tabBar: () => null,
  screenOptions: { headerShown: false },
  // 화면마다 포커스를 기기 DB 쿼리의 구독으로 내린다. 탭 화면은 안 보여도 마운트된 채라 끊지 않으면 다시 읽는다.
  // 창 폭은 보이는 화면에 먼저 내린다. 화면을 돌릴 때 가려진 탭을 다 그릴 때까지 기다리지 않게 한다.
  // 페이지를 떠나면 그 화면을 처음 상태로 돌린다. 탭 화면은 마운트된 채라 두면 고른 캐릭터 · 기간 · 스크롤이 남는다.
  screenLayout: ({
    children,
    navigation,
    route,
  }: {
    children: ReactNode
    navigation: ScreenNavigation
    route: { key: string; name: string }
  }) => (
    <ScreenBackdrop>
      <ScreenQuerySubscription navigation={navigation}>
        <ScreenLayoutProvider>
          <PageVisitBoundary navigation={navigation} route={route}>
            {children}
          </PageVisitBoundary>
        </ScreenLayoutProvider>
      </ScreenQuerySubscription>
    </ScreenBackdrop>
  ),
} as const
