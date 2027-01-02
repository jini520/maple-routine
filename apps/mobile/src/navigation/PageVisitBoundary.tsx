/**
 * 탭 페이지를 떠나면 그 화면에 알려 세부 상태를 처음 값으로 돌리는 감싸개. 내비게이터의 `screenLayout` 이 탭 화면마다 둔다.
 *
 * 탭 화면은 서로 언마운트하지 않아서, 가만두면 다른 페이지에 다녀와도 고른 캐릭터 · 탭 · 기간 · 스크롤이 남는다. 알리면
 * `usePageState` 로 든 상태가 처음 값으로 돌아간다. 새 키로 다시 마운트해서 비우지 않는다. 되풀이할수록 메모리 정리가 길어져 앱이
 * 느려진다.
 *
 * 하위 페이지가 위에 쌓인 것은 떠난 것이 아니다(`current-page.ts`). 그동안은 그대로 둔다.
 */
import { useEffect, type ReactNode } from 'react'

import { BAR_SETTLE_MS } from '../components/organisms/BottomBar/bar-motion'
import { runAfterTransitionEnd, type TransitionSource } from '../hooks/useRunAfterTransition'
import { PageVisitContext, usePageVisitSource } from '@maple-routine/core/features/page-visit/page-state'
import { layerOfPage } from '@maple-routine/core/navigation/bar-groups'
import { getCurrentPage, subscribeCurrentPage } from './current-page'
import { LAYER_STACK_ID, type TabRouteName } from './routes'

/**
 * 위에 층이 밀려 들어오는 전환을 기다리는 시간 제한. 전환이 끝났다는 알림이 오지 않아도 이 뒤에는 처음 값으로 돌린다.
 * 전환(약 350ms)보다 짧으면 밀려 나가는 화면이 처음으로 돌아가는 것이 보인다.
 */
const COVERED_FALLBACK_MS = 1000

interface NavigatorState {
  index: number
  routes: readonly { key: string; name: string }[]
}

/** `screenLayout` 이 받는 탭 화면 내비게이션 가운데 이 감싸개가 쓰는 부분. */
export interface PageVisitNavigation extends TransitionSource {
  getState: () => NavigatorState
  getParent: ((id: string) => { getState: () => NavigatorState } | undefined) & TransitionSource['getParent']
}

export function PageVisitBoundary(props: {
  navigation: PageVisitNavigation
  route: { key: string; name: string }
  children: ReactNode
}): React.JSX.Element {
  const { navigation, route } = props
  const [source, leave] = usePageVisitSource()

  useEffect(() => {
    const page = route.name as TabRouteName
    let mounted = true
    let wasCurrent = getCurrentPage() === page
    let sideways: ReturnType<typeof setTimeout> | null = null

    /** 아직 떠나 있고 이 페이지의 층이 스택에 남아 있을 때만 돌린다. 빠지는 층은 곧 언마운트된다. */
    const reset = (): void => {
      if (!mounted || getCurrentPage() === page) return
      const layers = navigation.getParent(LAYER_STACK_ID)?.getState().routes ?? []
      if (!layers.some((layer) => layer.name === layerOfPage(page))) return
      leave()
    }

    const unsubscribe = subscribeCurrentPage(() => {
      const isCurrent = getCurrentPage() === page
      if (wasCurrent && !isCurrent) {
        // 옆 탭으로 옮겼으면 이미 가려졌지만 바 알약이 새 칸에 앉고 판이 다시 차는 중이다. 가려진 화면을 다시 그리는 일이 그
        // 움직임과 겹치면 바가 끊기므로 바 움직임이 끝난 뒤에 돌린다. 이 탭이 그대로 보이는 채라면 위에 층이 밀려 들어오는 중이고,
        // 지금 돌리면 밀려 나가는 화면이 처음으로 돌아가는 것이 보이므로 전환이 끝난 뒤에 돌린다.
        const state = navigation.getState()
        if (state.routes[state.index]?.key === route.key) runAfterTransitionEnd(navigation, reset, COVERED_FALLBACK_MS)
        else {
          if (sideways !== null) clearTimeout(sideways)
          sideways = setTimeout(reset, BAR_SETTLE_MS)
        }
      }
      wasCurrent = isCurrent
    })
    return () => {
      mounted = false
      if (sideways !== null) clearTimeout(sideways)
      unsubscribe()
    }
  }, [navigation, route.key, route.name, leave])

  return <PageVisitContext.Provider value={source}>{props.children}</PageVisitContext.Provider>
}
