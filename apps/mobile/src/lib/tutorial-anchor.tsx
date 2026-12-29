import { useCallback, useContext } from 'react'
import { View, type ViewProps } from 'react-native'

import type { TutorialAnchor as AnchorName } from '@maple-routine/core/features/tutorial/steps'

import { DemoStage } from './demo-stage'
import { registerTutorialAnchor, TutorialFrame, TutorialScroller } from './tutorial-anchor-registry'

/**
 * 튜토리얼이 가리킬 곳을 등록하는 상자. 데모 화면 안에서만 등록한다.
 *
 * `View` 라서 그 위치에 있던 `View` 를 바꿔 쓰면 배치가 그대로다.
 *
 * @example <TutorialAnchor name="boss-manage-save">…</TutorialAnchor>
 * @example <TutorialAnchor name="boss-manage-row" of={entry.key}>…</TutorialAnchor>
 */
export function TutorialAnchor({
  name,
  of,
  coveredBottom = 0,
  ...props
}: ViewProps & {
  /** 여럿이면 데모가 이 줄을 고른 이름으로 등록한다. `null` 이면 등록하지 않는다 */
  name: AnchorName | readonly AnchorName[] | null
  /** 목록의 줄이면 그 줄의 열쇠. 데모가 고른 줄만 등록한다 */
  of?: string
  /** 스크롤 뷰의 아래쪽을 덮은 줄의 높이 */
  coveredBottom?: number
}): React.JSX.Element {
  const stage = useContext(DemoStage)
  const scroller = useContext(TutorialScroller)
  const frame = useContext(TutorialFrame)
  const names = name === null || stage === null ? [] : [name].flat()
  const picked = names.find((each) => of === undefined || stage!.targets[each] === of) ?? null
  const ref = useCallback(
    (node: View | null) => (node === null || picked === null ? undefined : registerTutorialAnchor(picked, { node, scroller, frame, coveredBottom })),
    [picked, scroller, frame, coveredBottom],
  )
  return <View ref={ref} collapsable={picked === null ? undefined : false} {...props} />
}
