/**
 * 탭 페이지를 떠나면 그 페이지를 새로 그려 두는 감싸개. 내비게이터의 `screenLayout` 이 탭 화면마다 둔다.
 *
 * 탭 화면은 서로 언마운트하지 않아서, 가만두면 다른 페이지에 다녀와도 고른 캐릭터 · 탭 · 기간 · 스크롤이 남는다.
 * 페이지를 떠났을 때 자식을 새 키로 다시 마운트해 그 상태를 모두 처음으로 돌린다. 페이지마다 따로 비우지 않으므로
 * 새 상태를 더해도 따로 고칠 곳이 없다.
 *
 * 하위 페이지가 위에 쌓인 것은 떠난 것이 아니다(`current-page.ts`). 그동안은 그대로 둔다.
 */
import { Fragment, useEffect, useState, type ReactNode } from 'react'

import { BAR_SETTLE_MS } from '../components/organisms/BottomBar/bar-motion'
import { runAfterTransitionEnd, type TransitionSource } from '../hooks/useRunAfterTransition'
import { layerOfPage } from '@maple-routine/core/navigation/bar-groups'
import { getCurrentPage, subscribeCurrentPage } from './current-page'
import { LAYER_STACK_ID, type TabRouteName } from './routes'

/**
 * 위에 층이 밀려 들어오는 전환을 기다리는 시간 제한. 전환이 끝났다는 알림이 오지 않아도 이 뒤에는 새로 그린다.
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
  const [visit, setVisit] = useState(0)

  useEffect(() => {
    const page = route.name as TabRouteName
    let mounted = true
    let wasCurrent = getCurrentPage() === page
    let sideways: ReturnType<typeof setTimeout> | null = null

    /** 아직 떠나 있고 이 페이지의 층이 스택에 남아 있을 때만 새로 그린다. 빠지는 층을 다시 그리면 곧 버릴 화면이 조회를 부른다. */
    const renew = (): void => {
      if (!mounted || getCurrentPage() === page) return
      const layers = navigation.getParent(LAYER_STACK_ID)?.getState().routes ?? []
      if (!layers.some((layer) => layer.name === layerOfPage(page))) return
      setVisit((count) => count + 1)
    }

    const unsubscribe = subscribeCurrentPage(() => {
      const isCurrent = getCurrentPage() === page
      if (wasCurrent && !isCurrent) {
        // 옆 탭으로 옮겼으면 이미 가려졌지만 바 알약이 새 칸에 앉고 판이 다시 차는 중이다. 페이지 한 장을 다시 마운트하는 일이
        // 그 움직임과 겹치면 바가 끊기므로 바 움직임이 끝난 뒤에 그린다. 이 탭이 그대로 보이는 채라면 위에 층이 밀려 들어오는
        // 중이고, 지금 그리면 밀려 나가는 화면이 처음으로 돌아가는 것이 보이므로 전환이 끝난 뒤에 그린다.
        const state = navigation.getState()
        if (state.routes[state.index]?.key === route.key) runAfterTransitionEnd(navigation, renew, COVERED_FALLBACK_MS)
        else {
          if (sideways !== null) clearTimeout(sideways)
          sideways = setTimeout(renew, BAR_SETTLE_MS)
        }
      }
      wasCurrent = isCurrent
    })
    return () => {
      mounted = false
      if (sideways !== null) clearTimeout(sideways)
      unsubscribe()
    }
  }, [navigation, route.key, route.name])

  return <Fragment key={visit}>{props.children}</Fragment>
}
