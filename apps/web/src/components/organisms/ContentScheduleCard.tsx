import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { dailyContentStatus, weeklyContentStatus } from '@maple-routine/core/features/content-scheduler/content-status'
import type { ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'

import { ContentRow } from '../molecules/ContentRow'
import { GroupHeader, type CharacterCardHeadView } from './ScheduleCard'

/** 이만큼 넘는 묶음이 있으면 카드가 두 열을 차지하고 줄을 두 열로 세운다. 한 열로 두면 카드 하나가 화면 아래로 길게 늘어진다 */
const WIDE_GROUP_SIZE = 6
const ROW_HEIGHT = 56
const ROW_GAP = 6

/**
 * 카드가 차지할 열 수. 묶음 가운데 줄이 여섯 이상인 것이 있으면 두 열이다.
 *
 * @example contentCardSpan(list)
 */
export function contentCardSpan(list: ContentList | null): 1 | 2 {
  return list !== null && list.groups.some((group) => group.items.length >= WIDE_GROUP_SIZE) ? 2 : 1
}

/** 두 열로 세울 때 첫 열에 둘 줄 수. 위에서 아래로 읽고 다음 열로 넘어가서 첫 열이 하나 더 길다 */
function splitColumns<T>(items: readonly T[], columns: number): T[][] {
  if (columns === 1) return [[...items]]
  const first = Math.ceil(items.length / 2)
  return [items.slice(0, first), items.slice(first)]
}

/**
 * 재기 전의 카드 높이. 격자가 처음 그릴 때 쓰고, 그린 뒤에는 잰 높이로 바뀐다.
 *
 * @param headHeight 캐릭터 머리 44, 메이플 ID 머리 37
 */
export function estimateContentCardHeight(list: ContentList | null, span: number, headHeight: number): number {
  const padding = 16 * 2
  if (list === null || list.groups.length === 0) return padding + headHeight + 13 + 72
  const groups = list.groups.map((group) => {
    const rows = Math.ceil(group.items.length / (span === 2 ? 2 : 1))
    return 17 + ROW_GAP + rows * ROW_HEIGHT + (rows - 1) * ROW_GAP
  })
  return padding + headHeight + 13 + groups.reduce((sum, height) => sum + height, 0) + (groups.length - 1) * 13
}

function ContentItemRow({ item, list }: { readonly item: ScheduledContent; readonly list: ContentList }) {
  const status =
    item.section === 'daily'
      ? dailyContentStatus(item.content, list.characterLevel)
      : weeklyContentStatus(item.content, list.characterLevel, item.content.contentKey !== null && list.closedKeys.has(item.content.contentKey))
  return (
    <ContentRow
      name={status.name}
      art={status.illustrated ? contentArtOf(item.content.contentKey) : null}
      badge={status.badge}
      progress={status.progress}
    />
  )
}

/**
 * 한 카드의 묶음 목록. 묶음마다 제목 줄과 컨텐츠 줄이고, 두 열 카드는 줄을 두 열로 세운다.
 *
 * @example <ContentGroups list={list} columns={span} />
 */
export function ContentGroups({ list, columns }: { readonly list: ContentList; readonly columns: number }) {
  return (
    <div className="flex flex-col gap-[13px]">
      {list.groups.map((group) => (
        <section key={group.category ?? 'uncategorized'} className="flex flex-col gap-1.5">
          <GroupHeader label={group.label} count={group.count === null ? null : `${group.count.completed}/${group.count.total}`} />
          <div className="flex gap-2.5">
            {splitColumns(group.items, columns).map((column, index) => (
              <div key={index} className="flex min-w-0 flex-1 flex-col gap-1.5">
                {column.map((item) => (
                  <ContentItemRow key={`${item.section}:${item.content.contentKey ?? item.content.apiName}`} item={item} list={list} />
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/** 카드 머리. 일일 · 주간은 캐릭터, 공유는 메이플 ID 다 */
export type ContentCardHeadView =
  | ({ readonly kind: 'character' } & CharacterCardHeadView)
  | { readonly kind: 'mapleId'; readonly name: string; readonly members: readonly string[] }

/** 메이플 ID 카드의 머리. 별칭과 그 아래 `캐릭터 n명 · 이름들` 이다 */
export function MapleIdCardHead({ name, members }: { readonly name: string; readonly members: readonly string[] }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate text-sm font-bold text-text">{name}</span>
      <span className="truncate text-xs text-text-subtle">{`캐릭터 ${members.length}명 · ${members.join(', ')}`}</span>
    </div>
  )
}
