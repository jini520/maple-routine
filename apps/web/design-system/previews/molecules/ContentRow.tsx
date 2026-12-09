import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { dailyContentStatus } from '@maple-routine/core/features/content-scheduler/content-status'
import { contentDisplayNameOf, findContent } from '@maple-routine/core/lib/scheduler/contents'
import type { DailyContent } from '@maple-routine/core/types'

import { ContentRow, ContentStatusBadge } from '../../../src/components/molecules/ContentRow'
import type { Cards } from '../../card'
import { ADELE } from '../../demo'

const QUEST_KEY = 'daily_quest_geardrak'
const COUNT_KEY = 'monster_park'
const EPIC_DUNGEON_KEY = 'epic_dungeon_aurum_regis'

/** 컨텐츠 표 줄로 만든 일일 컨텐츠. 횟수는 0 이나 표의 최대 횟수다 */
function dailyOf(key: string, filled: boolean, questState: DailyContent['questState']): DailyContent {
  const entry = findContent(key)
  const maxCount = entry?.max_count ?? 0
  return {
    contentKey: key,
    apiName: entry?.content_name ?? key,
    kind: entry?.type ?? 'contents',
    isRegistered: true,
    nowCount: filled ? maxCount : 0,
    maxCount,
    questState,
  }
}

function statusOf(key: string, filled: boolean, questState: DailyContent['questState']) {
  return dailyContentStatus(dailyOf(key, filled, questState), ADELE.level)
}

export const cards = {
  ContentStatusBadge: {
    height: 90,
    render: () => (
      <div className="flex items-center gap-2 rounded-xl bg-media-surface p-3">
        {[statusOf(QUEST_KEY, false, 0), statusOf(QUEST_KEY, false, 1), statusOf(QUEST_KEY, false, 2), statusOf(COUNT_KEY, false, null)].map((status) =>
          status.badge === null ? null : <ContentStatusBadge key={status.badge.label} badge={status.badge} />,
        )}
      </div>
    ),
  },
  ContentRow: {
    height: 340,
    render: () => {
      const quest = statusOf(QUEST_KEY, false, 2)
      const count = statusOf(COUNT_KEY, false, null)
      const full = statusOf(COUNT_KEY, true, null)
      return (
        <div className="flex w-[330px] flex-col gap-1.5">
          <ContentRow name={quest.name} art={contentArtOf(QUEST_KEY)} badge={quest.badge} progress={quest.progress} />
          <ContentRow name={count.name} art={contentArtOf(COUNT_KEY)} badge={count.badge} progress={count.progress} />
          <ContentRow name={full.name} art={contentArtOf(COUNT_KEY)} badge={full.badge} progress={full.progress} />
          <ContentRow name={contentDisplayNameOf(EPIC_DUNGEON_KEY, EPIC_DUNGEON_KEY)} art={contentArtOf(EPIC_DUNGEON_KEY)} checked />
          <ContentRow name={contentDisplayNameOf(EPIC_DUNGEON_KEY, EPIC_DUNGEON_KEY)} art={contentArtOf(EPIC_DUNGEON_KEY)} checked={false} />
        </div>
      )
    },
  },
} satisfies Cards
