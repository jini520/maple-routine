/**
 * 컨텐츠 스케줄러 목록의 카테고리 묶음과 묶음 제목 옆 수.
 *
 * 수는 링과 같은 함수(`dailyContentProgress` · `weeklyContentProgress`)로 센다. 따로 세면 묶음의 수를 더한 값과 링의 수가 어긋난다.
 */
import { contentCategoryNameOf, type ContentCategoryKey } from '../../lib/scheduler/content-categories'
import { contentCategoryOf } from '../../lib/scheduler/contents'
import { groupWeeklyLimitOf } from '../../lib/scheduler/group-weekly-limit'
import type { DailyContent, WeeklyContent } from '../../types'

import {
  dailyContentProgress,
  weeklyContentCompletion,
  weeklyContentProgress,
  type ContentProgress,
} from './content-completion'

/** 목록의 항목 하나. 공유 탭은 일일과 주간이 한 묶음에 섞인다. */
export type ScheduledContent =
  | { section: 'daily'; content: DailyContent }
  | { section: 'weekly'; content: WeeklyContent }

export interface ContentGroup {
  /** 컨텐츠 표에 없는 컨텐츠의 묶음은 `null` 이다. */
  category: ContentCategoryKey | null
  label: string
  items: ScheduledContent[]
  /** 셀 항목이 없으면(모두 `진행 불가`) `null` 이다. `0/0` 은 남은 일이 있다는 뜻으로 읽힌다. */
  count: ContentProgress | null
}

/** 컨텐츠 표에 없는 컨텐츠의 묶음 이름. 자동 모드에서 넥슨이 새로 낸 컨텐츠가 카테고리를 몰라 여기 모인다. */
const UNCATEGORIZED_LABEL = '기타'

export interface ContentGroupsInput {
  /** 화면에 그릴 순서대로. 묶음은 카테고리의 첫 등장 순서로 선다. */
  items: readonly ScheduledContent[]
  characterLevel: number | null
  /** `weeklyLimitClosedKeys` 의 결과. 링과 같은 값을 넘긴다. */
  closedKeys: ReadonlySet<string>
  /**
   * 에픽 던전 한도를 셀 주간 목록. 화면의 목록이 아니라 병합된 목록 전체다. 등록 안 한 던전의 완료도 한도를 채운다.
   * 링의 `weeklyLimitClosedKeys` 에 넘긴 목록과 같다.
   */
  limitContents: readonly WeeklyContent[]
  /** 이 차례의 카테고리를 앞세운다. 없는 카테고리는 첫 등장 순서로 그 뒤에, 표에 없는 컨텐츠는 맨 뒤에 선다. */
  categoryOrder?: readonly ContentCategoryKey[]
}

export function contentGroupsOf(input: ContentGroupsInput): ContentGroup[] {
  const groups = new Map<ContentCategoryKey | null, ScheduledContent[]>()
  for (const item of input.items) {
    const category = contentCategoryOf(item.content.contentKey)
    const items = groups.get(category)
    if (items === undefined) groups.set(category, [item])
    else items.push(item)
  }

  const order = input.categoryOrder ?? []
  const rankOf = (category: ContentCategoryKey | null): number => {
    if (category === null) return Number.POSITIVE_INFINITY
    const index = order.indexOf(category)
    return index === -1 ? order.length : index
  }

  // `sort` 는 안정 정렬이라 같은 순위의 카테고리는 첫 등장 순서를 지킨다.
  return [...groups.entries()]
    .sort(([a], [b]) => rankOf(a) - rankOf(b))
    .map(([category, items]) => ({
      category,
      label: category === null ? UNCATEGORIZED_LABEL : contentCategoryNameOf(category),
      items,
      count: countOf(category, items, input),
    }))
}

/**
 * 에픽 던전처럼 주간 한도가 있는 카테고리는 분모가 한도다. 네 곳 가운데 세 곳만 돌아서, 항목 수를 분모로 두면 세 곳을 끝내도 `3/4` 로 남는다.
 */
function countOf(
  category: ContentCategoryKey | null,
  items: readonly ScheduledContent[],
  input: ContentGroupsInput,
): ContentProgress | null {
  const limited =
    category === null
      ? null
      : groupWeeklyLimitOf(
          category,
          input.limitContents.map((content) => ({
            contentKey: content.contentKey,
            isComplete: weeklyContentCompletion(content) === 'complete',
          })),
        )
  if (limited !== null) return { completed: limited.completed, total: limited.limit }

  const daily = dailyContentProgress(
    items.flatMap((item) => (item.section === 'daily' ? [item.content] : [])),
    input.characterLevel,
  )
  const weekly = weeklyContentProgress(
    items.flatMap((item) => (item.section === 'weekly' ? [item.content] : [])),
    input.characterLevel,
    input.closedKeys,
  )
  const total = daily.total + weekly.total
  return total === 0 ? null : { completed: daily.completed + weekly.completed, total }
}
