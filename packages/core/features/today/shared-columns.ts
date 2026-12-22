import type { SharedContentGroupView } from './view-model'

/** 계열이 차지하는 줄 수. 제목 한 줄과 항목들이다. 두 열의 높이를 견주는 값이다 */
function groupRows(group: SharedContentGroupView): number {
  return 1 + group.items.length
}

/**
 * 공유 컨텐츠의 계열을 두 열로 가르는 함수. 앱 today 위젯과 좁은 웹 today 가 쓴다. 순서를 지키면서 두 열의 줄 수가 가장 고른 지점 하나를
 * 고른다.
 *
 * 순서를 안 바꾸므로 카탈로그 순서(`sharedGroupOrder`)가 화면에서 그대로 읽히고, 높이 차가 최소라 판이 가장 낮다. 오른쪽이 빈 배열이면
 * 부르는 쪽이 한 열만 그린다.
 *
 * @example const [left, right] = splitSharedColumns(view.sharedContents)
 */
export function splitSharedColumns(
  groups: readonly SharedContentGroupView[],
): readonly [readonly SharedContentGroupView[], readonly SharedContentGroupView[]] {
  const total = groups.reduce((sum, group) => sum + groupRows(group), 0)

  let cut = groups.length
  let smallestGap = Number.POSITIVE_INFINITY
  let left = 0
  for (const [index, group] of groups.entries()) {
    left += groupRows(group)
    const gap = Math.abs(left - (total - left))
    if (gap < smallestGap) {
      smallestGap = gap
      cut = index + 1
    }
  }

  return [groups.slice(0, cut), groups.slice(cut)]
}
