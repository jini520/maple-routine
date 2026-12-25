import { createContext, useCallback, useContext } from 'react'
import { View, type ViewProps } from 'react-native'

import type { TutorialAnchor as AnchorName } from '@maple-routine/core/features/tutorial/steps'

import { registerTutorialAnchor, type ScrollerRef } from './tutorial-anchor-registry'

const ScrollerContext = createContext<ScrollerRef | null>(null)

/** 안에 든 가리키는 곳을 굴릴 스크롤 뷰. 페이지 스크롤과 시트가 자기 참조를 준다. */
export const TutorialScroller = ScrollerContext.Provider

/**
 * 튜토리얼이 가리킬 곳을 등록하는 상자. `View` 라서 그 위치에 있던 `View` 를 바꿔 쓰면 배치가 그대로다.
 *
 * @example <TutorialAnchor name="boss-manage-save">…</TutorialAnchor>
 */
export function TutorialAnchor({
  name,
  ...props
}: ViewProps & {
  /** `null` 이면 등록하지 않는다. 목록의 첫 줄만 가리킬 때 나머지 줄이 준다 */
  name: AnchorName | null
}): React.JSX.Element {
  const scroller = useContext(ScrollerContext)
  const ref = useCallback(
    (node: View | null) => (node === null || name === null ? undefined : registerTutorialAnchor(name, { node, scroller })),
    [name, scroller],
  )
  return <View ref={ref} collapsable={false} {...props} />
}
