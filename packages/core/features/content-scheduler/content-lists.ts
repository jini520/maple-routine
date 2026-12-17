/**
 * 컨텐츠 스케줄러가 한 캐릭터나 한 메이플 ID 에 그리는 목록. 앱은 고른 하나를, 웹은 카드마다 하나를 그리는데 묶음 · 레벨 · 마감 판정이
 * 같아야 해서 한 곳에서 만든다.
 */
import { categorizeContentEntries, type ContentCategoryGroup } from '../../lib/scheduler/content-category'
import { weeklyCategoryOrder } from '../../lib/scheduler/content-categories'
import { getShareScope, sharedCategoryOrder } from '../../lib/scheduler/scheduler-content-scope'
import { contentTemplate, effectiveTemplateEntries } from '../../lib/scheduler/scheduler-content-template'
import type { ManualTrackedItem } from '../../storage/manual-tracked-content'
import type { TrackingMode } from '../../storage/tracking-mode'
import { weeklyLimitClosedKeys } from './content-completion'
import { contentGroupsOf, type ContentGroup, type ScheduledContent } from './content-groups'
import { displayedDailyContents, displayedWeeklyContents } from './displayed-contents'
import { sharedTemplate, type SharedContents } from './shared-contents'
import type { ContentCharacterView } from './views'

export interface ContentList {
  readonly groups: ContentGroup[]
  /** 카드의 진행 불가를 가를 레벨. 공유 목록은 캐릭터가 여럿이라 `null` 이다 */
  readonly characterLevel: number | null
  /** 카드의 `마감` 을 정한 key. 링 · 묶음 수와 같은 값 */
  readonly closedKeys: ReadonlySet<string>
  /** 그릴 항목 수. 0 이면 빈 상태 */
  readonly itemCount: number
}

export interface CharacterContentListInput {
  readonly manualItems: readonly ManualTrackedItem[]
  readonly mode: TrackingMode
  /** 지금 주간 기간 키. 시작 기간 전인 줄을 거른다 */
  readonly weeklyPeriodKey: string
}

/**
 * 한 캐릭터의 일일이나 주간 목록. 에픽 던전 한도는 화면의 목록이 아니라 병합된 주간 목록 전체로 센다. 등록하지 않은 던전의 완료도
 * 한도를 채운다.
 *
 * @example characterContentList(selected, 'daily', { manualItems, mode, weeklyPeriodKey })
 */
export function characterContentList(
  character: ContentCharacterView,
  tab: 'daily' | 'weekly',
  input: CharacterContentListInput,
): ContentList {
  const contentsInput = {
    dailyContents: character.dailyContents,
    weeklyContents: character.weeklyContents,
    manualItems: [...input.manualItems],
  }
  const characterLevel = character.level ?? null
  const closedKeys = weeklyLimitClosedKeys(character.weeklyContents)
  const items: ScheduledContent[] =
    tab === 'daily'
      ? displayedDailyContents(contentsInput, input.mode, input.weeklyPeriodKey).map((content) => ({ section: 'daily', content }))
      : displayedWeeklyContents(contentsInput, input.mode, input.weeklyPeriodKey).map((content) => ({ section: 'weekly', content }))
  const groups = contentGroupsOf({
    items,
    characterLevel,
    closedKeys,
    limitContents: character.weeklyContents,
    categoryOrder: tab === 'weekly' ? weeklyCategoryOrder() : undefined,
  })
  return { groups, characterLevel, closedKeys, itemCount: items.length }
}

/**
 * 한 메이플 ID 의 공유 목록. 일일과 주간이 한 묶음에 섞인다.
 *
 * @example sharedContentList(sharedContentsOf(input, mapleId, mode, weeklyPeriodKey))
 */
export function sharedContentList(contents: SharedContents): ContentList {
  const items: ScheduledContent[] = [
    ...contents.daily.map((content): ScheduledContent => ({ section: 'daily', content })),
    ...contents.weekly.map((content): ScheduledContent => ({ section: 'weekly', content })),
  ]
  const groups = contentGroupsOf({
    items,
    characterLevel: null,
    closedKeys: contents.closedKeys,
    limitContents: contents.limitContents,
    categoryOrder: sharedCategoryOrder(),
  })
  return { groups, characterLevel: null, closedKeys: contents.closedKeys, itemCount: items.length }
}

/**
 * 컨텐츠 관리의 줄 묶음. 일일 · 주간은 캐릭터마다 진행하는 컨텐츠만, 공유는 메이플 ID 가 함께 진행하는 컨텐츠만이다. 시작 기간 전인 줄은
 * 고를 수 없어 뺀다.
 *
 * @param weeklyPeriodKey 지금 주간 기간 키
 * @example contentManageGroups('weekly', getCurrentBossProfitPeriod('weekly', new Date()).periodKey)
 */
export function contentManageGroups(tab: 'daily' | 'weekly' | 'shared', weeklyPeriodKey: string): ContentCategoryGroup[] {
  const entries =
    tab === 'shared' ? sharedTemplate() : contentTemplate()[tab].filter((entry) => getShareScope(entry.key) === 'character')
  const order = tab === 'shared' ? sharedCategoryOrder() : tab === 'weekly' ? weeklyCategoryOrder() : undefined
  return categorizeContentEntries(effectiveTemplateEntries(entries, weeklyPeriodKey), order)
}
