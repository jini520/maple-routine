/**
 * 안드로이드 하단바의 행과 그 행에서 고른 칸. 바와 앱 디자인 시스템의 브라우저 판이 같은 행을 그린다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 계산을 베끼지 않고 가져다 쓰기 때문이다.
 */
import {
  BAR_GROUPS,
  barLayer,
  groupById,
  groupOfPage,
  visibleSubs,
  type BarOrder,
  type GroupId,
} from '@maple-routine/core/navigation/bar-groups'
import type { TabRouteName } from '../../../navigation/routes'

/** 행 이름. 그룹 행은 `group`, 하위 행은 그 그룹의 id. */
export type RowKey = 'group' | GroupId

export interface RowItem {
  key: GroupId | TabRouteName
  label: string
}

export interface Row {
  key: RowKey
  items: readonly RowItem[]
}

/** 보이는 행과 그 행의 선택 칸. */
export interface Shown {
  row: string
  active: number
}

export function rowsOf(order: BarOrder): readonly Row[] {
  return [
    { key: 'group', items: order.groups.map(groupById).map((group) => ({ key: group.id, label: group.label })) },
    ...BAR_GROUPS.filter((group) => group.subs.length > 0).map((group) => ({
      key: group.id,
      items: visibleSubs({ page: group.subs[0].page, lastSub: {}, order }).map((sub) => ({ key: sub.page, label: sub.label })),
    })),
  ]
}

/** 그 페이지를 보여 줄 행과 칸. */
export function shownOf(page: TabRouteName, rows: readonly Row[], order: BarOrder): Shown {
  const group = groupOfPage(page)
  const row: RowKey = barLayer({ page, lastSub: {}, order }) === 'group' ? 'group' : group.id
  const key = row === 'group' ? group.id : page
  const items = rows.find((candidate) => candidate.key === row)?.items ?? []
  return { row, active: Math.max(0, items.findIndex((item) => item.key === key)) }
}
