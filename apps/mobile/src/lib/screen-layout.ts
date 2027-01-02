/**
 * 화면 크기 구간과 콘텐츠 폭. 창 크기를 직접 읽는 유일한 판정.
 *
 * 화면마다 따로 판정하면 기준이 갈린다. 그래서 콘텐츠 폭 · 하단바 모양 · 위아래 여백이 모두 이 값을 따른다.
 * 창 크기가 필요한 곳은 `useWindowDimensions` 대신 `useScreenLayout()` 을 쓴다(`window-width-policy.test.ts`).
 */
import { createContext, createElement, useContext, useDeferredValue, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { Dimensions, Platform } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'

import { useQuerySubscribed } from '@maple-routine/core/features/query/subscription'
import { resolveScreenLayout, type ScreenLayout } from './resolve-screen-layout'

export {
  SIDE_RAIL_EDGE_GAP_PX,
  fullWidthStripStyle,
  isTabletLayout,
  resolveScreenLayout,
  type ScreenLayout,
  type ScreenLayoutKind,
} from './resolve-screen-layout'

/** 탭 화면이 내리는 구간과 콘텐츠 폭. 감싸개 밖이면 `null` 이라 창을 직접 읽는다. */
const LayoutContext = createContext<ScreenLayout | null>(null)

function subscribeWindow(onChange: () => void): () => void {
  const subscription = Dimensions.addEventListener('change', onChange)
  return () => subscription.remove()
}
const subscribeNothing = (): (() => void) => () => undefined

/** 오른쪽 안전영역. `useSafeAreaInsets` 는 프로바이더 밖(atom 테스트)에서 던져서 컨텍스트로 읽는다. 프로바이더가 없으면 0 이다. */
function useInsetRightPx(): number {
  return useContext(SafeAreaInsetsContext)?.right ?? 0
}

/** 창 크기에서 바로 나온 값. `subscribed` 가 거짓이면 창이 바뀌어도 다시 그리지 않는다. */
function useWindowLayout(subscribed: boolean): ScreenLayout {
  const subscribe = subscribed ? subscribeWindow : subscribeNothing
  const windowWidthPx = useSyncExternalStore(subscribe, () => Dimensions.get('window').width)
  const windowHeightPx = useSyncExternalStore(subscribe, () => Dimensions.get('window').height)
  const insetRightPx = useInsetRightPx()
  return useMemo(
    () => resolveScreenLayout({ windowWidthPx, windowHeightPx, insetRightPx, platform: Platform.OS }),
    [windowWidthPx, windowHeightPx, insetRightPx],
  )
}

/**
 * 탭 화면 하나에 구간과 콘텐츠 폭을 내리는 감싸개. 창이 바뀌면 보이는 화면은 바로 받고, 가려진 화면은 그 뒤에 받는다.
 *
 * 한꺼번에 내리면 가려진 탭까지 모두 그린 뒤에야 화면이 바뀌어서, 태블릿을 돌릴 때 옛 배치가 남는다. 보이는지는
 * `ScreenQuerySubscription` 이 내린 값으로 안다.
 */
export function ScreenLayoutProvider(props: { children: ReactNode }): React.JSX.Element {
  const visible = useQuerySubscribed()
  const now = useWindowLayout(true)
  const later = useDeferredValue(now)
  return createElement(LayoutContext.Provider, { value: visible ? now : later }, props.children)
}

/** 지금 화면의 구간과 콘텐츠 폭을 내는 훅. */
export function useScreenLayout(): ScreenLayout {
  const given = useContext(LayoutContext)
  const own = useWindowLayout(given === null)
  return given ?? own
}

/**
 * `maxPx` 에서 멈춘 콘텐츠 폭. 창이 바뀌어도 이 값이 그대로면 다시 그리지 않는다.
 *
 * @example const width = useContentWidthUpTo(432)
 */
export function useContentWidthUpTo(maxPx: number): number {
  const insetRightPx = useInsetRightPx()
  return useSyncExternalStore(subscribeWindow, () => {
    const { width, height } = Dimensions.get('window')
    const layout = resolveScreenLayout({ windowWidthPx: width, windowHeightPx: height, insetRightPx, platform: Platform.OS })
    return Math.min(layout.contentWidthPx, maxPx)
  })
}
