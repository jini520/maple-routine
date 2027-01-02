// 떠날 수 있는 페이지. 내비게이터의 `PageVisitBoundary` 가 하는 일 가운데 떠났다고 알리는 것만 한다. 한 번에 하나만 그린다.
import { useEffect, type ReactNode } from 'react'

import { PageVisitContext, usePageVisitSource } from '@maple-routine/core/features/page-visit/page-state'
import { holdLeave } from './leave-page'

export function TestPage(props: { children: ReactNode }): React.JSX.Element {
  const [page, leave] = usePageVisitSource()
  useEffect(() => {
    holdLeave(leave)
    return () => holdLeave(null)
  }, [leave])
  return <PageVisitContext.Provider value={page}>{props.children}</PageVisitContext.Provider>
}
