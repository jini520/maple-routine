import { BOSS_CARD_STATUS_LABEL } from '@maple-routine/core/features/boss-scheduler/boss-cards'
import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { QUEST_STATE_BADGES } from '@maple-routine/core/features/content-scheduler/content-status'
import { contentTileNameOf } from '@maple-routine/core/features/content-scheduler/content-tile-name'
import { bossPortraitArt } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { contentDisplayNameOf, findContent } from '@maple-routine/core/lib/scheduler/contents'
import { Users } from 'lucide-react'

import { imageSrc } from '../../../src/lib/image-ref'
import { DifficultyBadge } from '../../../src/components/atoms/DifficultyBadge'
import { ScheduleTile, TileNameLine, TileNumber, TileWord } from '../../../src/components/molecules/ScheduleTile'
import type { Cards } from '../../card'

const QUEST_KEY = 'daily_quest_geardrak'
const COUNT_KEY = 'monster_park'
const BOSS_KEY = 'black_mage'

const MAX_COUNT = findContent(COUNT_KEY)?.max_count ?? 0
const COMPLETE = { tone: 'complete', label: QUEST_STATE_BADGES[2].label } as const
const ACTIVE = { tone: 'active', label: QUEST_STATE_BADGES[1].label } as const

function regionIcon(key: string) {
  const url = contentArtOf(key).iconUrl
  return url == null ? null : <img src={imageSrc(url)} alt="" aria-hidden="true" className="size-4 shrink-0 rounded-[3.2px] object-contain" />
}

function questName() {
  const { region, title } = contentTileNameOf(QUEST_KEY, contentDisplayNameOf(QUEST_KEY, QUEST_KEY))
  return region === null ? (
    <TileNameLine lead={regionIcon(QUEST_KEY)}>{title}</TileNameLine>
  ) : (
    <>
      <TileNameLine lead={regionIcon(QUEST_KEY)} muted>
        {region}
      </TileNameLine>
      <TileNameLine>{title}</TileNameLine>
    </>
  )
}

function contentTile(mark: typeof COMPLETE | typeof ACTIVE | null) {
  const art = contentArtOf(QUEST_KEY)
  return (
    <ScheduleTile art={{ image: art.source, crop: art.crop }} mark={mark} meta={null}>
      {questName()}
    </ScheduleTile>
  )
}

function countTile(now: number) {
  const art = contentArtOf(COUNT_KEY)
  return (
    <ScheduleTile art={{ image: art.source, crop: art.crop }} mark={now >= MAX_COUNT ? COMPLETE : null} meta={<TileNumber value={String(now)} unit={`/${MAX_COUNT}`} />}>
      <TileNameLine>{contentDisplayNameOf(COUNT_KEY, COUNT_KEY)}</TileNameLine>
    </ScheduleTile>
  )
}

function bossTile(closed: boolean) {
  return (
    <ScheduleTile
      art={bossPortraitArt(bossPortraitAssetIdOf(BOSS_KEY))}
      mark={closed ? null : COMPLETE}
      meta={
        <>
          {closed ? <TileWord label={BOSS_CARD_STATUS_LABEL.closed} /> : null}
          <span className="flex items-center gap-[3px]">
            <Users aria-hidden="true" size={14} strokeWidth={2} className="shrink-0 text-media-ink drop-shadow-[0_1px_2px_rgb(0_0_0/0.8)]" />
            <TileNumber value="2" unit="인" />
          </span>
        </>
      }
      action={{ label: bossNameOf(BOSS_KEY, BOSS_KEY), onPress: () => undefined }}
    >
      <TileNameLine lead={<DifficultyBadge difficulty="extreme" size="xs" />}>{bossNameOf(BOSS_KEY, BOSS_KEY)}</TileNameLine>
    </ScheduleTile>
  )
}

export const cards = {
  TileNumber: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-4 rounded-xl bg-media-surface px-3 py-2">
        <TileNumber value="7" unit={`/${MAX_COUNT}`} />
        <TileNumber value="2" unit="인" />
      </div>
    ),
  },
  TileWord: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-4 rounded-xl bg-media-surface px-3 py-2">
        <TileWord label={BOSS_CARD_STATUS_LABEL.closed} />
        <TileWord label={BOSS_CARD_STATUS_LABEL.blocked} />
      </div>
    ),
  },
  ScheduleTile: {
    height: 200,
    render: () => (
      <div className="grid grid-cols-[repeat(4,136px)] gap-2 rounded-[24px] bg-panel p-4">
        {contentTile(null)}
        {contentTile(ACTIVE)}
        {contentTile(COMPLETE)}
        {countTile(7)}
        {countTile(MAX_COUNT)}
        {bossTile(false)}
        {bossTile(true)}
      </div>
    ),
  },
  TileNameLine: {
    height: 110,
    render: () => (
      <div className="flex w-[136px] flex-col gap-2 rounded-xl bg-media-surface px-[7px] py-1.5">
        <span className="flex min-w-0 flex-col">{questName()}</span>
        <TileNameLine lead={<DifficultyBadge difficulty="extreme" size="xs" />}>{bossNameOf(BOSS_KEY, BOSS_KEY)}</TileNameLine>
      </div>
    ),
  },
} satisfies Cards
