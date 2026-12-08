/**
 * 하단바가 밖과 주고받는 값. 플랫폼별 바(`BottomBar.ios.tsx` · `BottomBar.android.tsx`)가 같은 모양을 받는다.
 */
import type { LayerRouteName, TabRouteName } from '../../../navigation/routes'

/**
 * 바가 아는 이동은 둘뿐이다.
 *
 * 층 화면 이름과 중첩 파라미터의 모양은 `LayerStack` 에서 끝난다. 바가 내비게이션 구조를 직접 알면
 * 구조를 바꿀 때마다 바가 함께 움직인다.
 */
export interface BarNavigation {
  /** 그 층 화면으로 가며 안쪽 페이지를 지정하는 이동. 스택에 없으면 한 단 쌓이고, 있으면 그리로 돌아간다. */
  openLayer(layer: LayerRouteName, page: TabRouteName): void
  /** 한 단 올라가는 이동. 가장자리 스와이프가 만드는 것과 같은 결과다. */
  goBack(): void
}

export interface BottomBarProps {
  /** react-navigation 이 알려 주는 지금 화면(`page-from-layer-state.ts`). */
  page: TabRouteName
  /** ← 를 눌렀을 때 돌아갈 페이지. 행을 내비게이션이 끝나기 전에 바꾸려고 받는다. */
  pageBelow: TabRouteName | null
  navigation: BarNavigation
}
