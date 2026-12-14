import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { contentDisplayNameOf } from '@maple-routine/core/lib/scheduler/contents'

import { ContentRow } from '../../../src/components/molecules/ContentRow'
import type { Cards } from '../../card'

const QUEST_KEY = 'daily_quest_geardrak'
const EPIC_DUNGEON_KEY = 'epic_dungeon_aurum_regis'

export const cards = {
  ContentRow: {
    height: 150,
    render: () => (
      <div className="flex w-[330px] flex-col gap-1.5">
        <ContentRow name={contentDisplayNameOf(QUEST_KEY, QUEST_KEY)} art={contentArtOf(QUEST_KEY)} checked />
        <ContentRow name={contentDisplayNameOf(EPIC_DUNGEON_KEY, EPIC_DUNGEON_KEY)} art={contentArtOf(EPIC_DUNGEON_KEY)} checked={false} />
      </div>
    ),
  },
} satisfies Cards
