/**
 * 화면 크기 구간과 콘텐츠 폭. 창 크기를 직접 읽는 유일한 판정.
 *
 * 화면마다 따로 판정하면 기준이 갈린다. 그래서 콘텐츠 폭 · 하단바 모양 · 위아래 여백이 모두 이 값을 따른다.
 * 창 크기가 필요한 곳은 `useWindowDimensions` 대신 `useScreenLayout()` 을 쓴다(`window-width-policy.test.ts`).
 */
import { createContext, createElement, use, useContext, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Dimensions, Platform, type LayoutChangeEvent } from 'react-native'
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

/** 창이 바뀌고 가려진 화면을 그리기 시작할 때까지. 창이 도는 애니메이션(약 0.35초)과 보이는 화면의 차트가 폭을 재고 다시 그리는 것이 먼저다. */
const HIDDEN_START_MS = 600
/** 가려진 화면 하나를 그리고 다음 화면을 그릴 때까지. 그사이에 누르기가 돈다. */
const HIDDEN_GAP_MS = 30

/** 배치 값을 내는 곳. 탭 화면마다 하나씩 있고, 감싸개 밖에서는 창이다. */
interface LayoutSource {
  get: () => ScreenLayout
  subscribe: (onChange: () => void) => () => void
}

/** 탭 화면이 내리는 배치 값. 감싸개 밖이면 `null` 이라 창을 직접 읽는다. */
const LayoutContext = createContext<LayoutSource | null>(null)

function subscribeWindow(onChange: () => void): () => void {
  const subscription = Dimensions.addEventListener('change', onChange)
  return () => subscription.remove()
}

/** 계산해 둔 배치. 같은 창에 새 객체를 내면 `useSyncExternalStore` 가 바뀐 값으로 본다. */
const layouts = new Map<string, ScreenLayout>()

function windowLayout(insetRightPx: number): ScreenLayout {
  const { width, height } = Dimensions.get('window')
  const key = `${Platform.OS}:${width}x${height}:${insetRightPx}`
  const known = layouts.get(key)
  if (known !== undefined) return known
  const layout = resolveScreenLayout({ windowWidthPx: width, windowHeightPx: height, insetRightPx, platform: Platform.OS })
  layouts.set(key, layout)
  return layout
}

/** 새 배치를 기다리는 가려진 화면들. 기다린 차례대로 하나씩 받는다. */
const waiting = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined

function runNext(): void {
  const [publish] = waiting
  if (publish === undefined) return
  waiting.delete(publish)
  publish()
  timer = setTimeout(runNext, HIDDEN_GAP_MS)
}

/** 창이 또 바뀌면 처음부터 다시 기다린다. */
function waitTurn(publish: () => void): void {
  waiting.add(publish)
  clearTimeout(timer)
  timer = setTimeout(runNext, HIDDEN_START_MS)
}

/** 탭 화면 하나의 배치 값. 보이면 창을 바로 따르고, 가려졌으면 차례를 기다린다. */
function createTabLayout(initialInsetRightPx: number): LayoutSource & {
  show: (visible: boolean, insetRightPx: number) => void
  connect: () => () => void
} {
  let insetRightPx = initialInsetRightPx
  let visible = false
  let layout = windowLayout(insetRightPx)
  const listeners = new Set<() => void>()

  const publish = (): void => {
    waiting.delete(publish)
    const next = windowLayout(insetRightPx)
    if (next === layout) return
    layout = next
    listeners.forEach((listener) => listener())
  }
  const follow = (): void => (visible ? publish() : waitTurn(publish))

  return {
    get: () => layout,
    subscribe: (onChange) => {
      listeners.add(onChange)
      return () => void listeners.delete(onChange)
    },
    show: (nextVisible, nextInsetRightPx) => {
      visible = nextVisible
      insetRightPx = nextInsetRightPx
      if (windowLayout(insetRightPx) !== layout) follow()
    },
    connect: () => {
      const disconnect = subscribeWindow(follow)
      return () => {
        disconnect()
        waiting.delete(publish)
      }
    },
  }
}

/**
 * 탭 화면 하나에 구간과 콘텐츠 폭을 내리는 감싸개. 창이 바뀌면 보이는 화면은 바로 받고, 가려진 화면은 그 뒤에 하나씩 받는다.
 *
 * 한꺼번에 내리면 가려진 탭까지 모두 그릴 때까지 JS 가 멈춰서, 태블릿을 돌릴 때 옛 배치가 남는다. 보이는지는
 * `ScreenQuerySubscription` 이 내린 값으로 안다.
 */
export function ScreenLayoutProvider(props: { children: ReactNode }): React.JSX.Element {
  const visible = useQuerySubscribed()
  const insetRightPx = useContext(SafeAreaInsetsContext)?.right ?? 0
  const [tab] = useState(() => createTabLayout(insetRightPx))
  useLayoutEffect(() => tab.connect(), [tab])
  useLayoutEffect(() => tab.show(visible, insetRightPx), [tab, visible, insetRightPx])
  return createElement(LayoutContext.Provider, { value: tab }, props.children)
}

const wholeLayout = (layout: ScreenLayout): ScreenLayout => layout

/**
 * 지금 화면의 구간과 콘텐츠 폭을 내는 훅. 값을 고르면 그 값이 바뀔 때만 다시 그린다.
 *
 * @param select 쓰는 값만 고르는 함수. 여러 값으로 계산하는 부품은 비우고 통째로 받는다
 * @example const isTablet = useScreenLayout(isTabletLayout)
 */
export function useScreenLayout(): ScreenLayout
export function useScreenLayout<T extends string | number | boolean | null | undefined>(select: (layout: ScreenLayout) => T): T
export function useScreenLayout(select: (layout: ScreenLayout) => unknown = wholeLayout): unknown {
  const tab = useContext(LayoutContext)
  // 감싸개 안에서는 안전영역을 읽지 않는다. 돌릴 때마다 값이 같은 새 객체가 와서, 읽으면 고른 값이 그대로여도 다시 그려진다.
  const insetRightPx = tab === null ? (use(SafeAreaInsetsContext)?.right ?? 0) : 0
  return useSyncExternalStore(tab?.subscribe ?? subscribeWindow, () => select(tab?.get() ?? windowLayout(insetRightPx)))
}

/**
 * iOS 의 창 크기를 앱 맨 바깥 화면이 놓인 크기로 맞추는 `onLayout` 처리기.
 *
 * 앱이 배경에서 먼저 켜지면 React Native 가 창을 찾지 못해, 화면을 돌릴 때마다 직전 방향의 크기를 알려 준다.
 *
 * @example <GestureHandlerRootView style={{ flex: 1 }} onLayout={syncWindowSize}>
 */
export function syncWindowSize(event: LayoutChangeEvent): void {
  if (Platform.OS !== 'ios') return
  const { width, height } = event.nativeEvent.layout
  const window = Dimensions.get('window')
  if (window.width === width && window.height === height) return
  Dimensions.set({ window: { ...window, width, height }, screen: Dimensions.get('screen') })
}
