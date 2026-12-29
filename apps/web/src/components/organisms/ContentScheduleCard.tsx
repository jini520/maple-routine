import { contentArtOf, contentTileArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { dailyContentCompletion, weeklyContentCompletion } from '@maple-routine/core/features/content-scheduler/content-completion'
import type { ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'
import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import {
  QUEST_STATE_BADGES,
  dailyContentStatus,
  weeklyContentStatus,
  type ContentBadge,
} from '@maple-routine/core/features/content-scheduler/content-status'
import { contentTileNameOf } from '@maple-routine/core/features/content-scheduler/content-tile-name'
import { GUILD_UNDERGROUND_WATERWAY_KEY } from '@maple-routine/core/lib/scheduler/content-kinds'
import type { ReactNode } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { ScheduleTile, TileNameLine, TileNumber, TileWord, useScheduleRows } from '../molecules/ScheduleTile'
import { TileGroup, TileGroups, type CharacterCardHeadView } from './ScheduleCard'

/** 퀘스트 상태(`완료` · `진행 중` · `시작 안함`). 타일은 이 글자를 쓰지 않고, 완료만 `CLEAR` 로 보인다 */
const QUEST_STATE_LABELS = new Set(Object.values(QUEST_STATE_BADGES).map((badge) => badge.label))

/** 숫자로 시작하는 배지(`7/14` · `2400점` · `61층` · `2회 완료`)를 숫자와 단위로 나눈다 */
const NUMBER_LABEL = /^(\d+)(.*)$/

/**
 * 배지를 타일의 오른쪽 위 글자와 완료로. 완료는 core 완료 판정을 따라서 다 찬 횟수 · 점수 · 층도 완료다. 그래야 묶음 제목의 완료 수와
 * 흐린 타일 수가 같다. `진행 불가` · `마감` 타일은 완료로 세지 않아 `CLEAR` 가 없다.
 */
function tileStateOf(badge: ContentBadge | null, completed: boolean): { readonly complete: boolean; readonly meta: ReactNode } {
  const number = badge === null ? null : NUMBER_LABEL.exec(badge.label)
  if (badge !== null && number === null && !QUEST_STATE_LABELS.has(badge.label)) return { complete: false, meta: <TileWord label={badge.label} /> }
  return { complete: completed, meta: number === null ? null : <TileNumber value={number[1]} unit={number[2]} /> }
}

function ContentTile({ item, list }: { readonly item: ScheduledContent; readonly list: ContentList }) {
  const status =
    item.section === 'daily'
      ? dailyContentStatus(item.content, list.characterLevel)
      : weeklyContentStatus(item.content, list.characterLevel, item.content.contentKey !== null && list.closedKeys.has(item.content.contentKey))
  const completed = (item.section === 'daily' ? dailyContentCompletion(item.content) : weeklyContentCompletion(item.content)) === 'complete'
  const { complete, meta } = tileStateOf(status.badge, completed)
  // 줄은 관리 창 줄과 같은 카드 그림이다. 타일 그림은 타일 모양으로 자른 것이라 넓은 줄에 맞지 않는다.
  const rows = useScheduleRows()
  const art = status.illustrated ? (rows ? contentArtOf(item.content.contentKey) : contentTileArtOf(item.content.contentKey)) : null
  const { region, title } = contentTileNameOf(item.content.contentKey, status.name)
  const icon =
    art?.iconUrl == null ? null : <img src={imageSrc(art.iconUrl)} alt="" aria-hidden="true" className="size-4 shrink-0 rounded-[3.2px] object-contain" />
  return (
    <ScheduleTile
      art={art === null ? null : { image: art.source, crop: art.crop }}
      complete={complete}
      // 지하 수로는 점수에 상한이 없어 다 했다는 뜻의 `CLEAR` 를 달지 않는다. 그 주에 참여했으면 완료로 세어 흐리기만 한다.
      mark={item.content.contentKey !== GUILD_UNDERGROUND_WATERWAY_KEY}
      meta={meta}
    >
      {region === null ? (
        <TileNameLine lead={icon}>{title}</TileNameLine>
      ) : (
        <>
          <TileNameLine lead={icon} muted>
            {region}
          </TileNameLine>
          <TileNameLine>{title}</TileNameLine>
        </>
      )}
    </ScheduleTile>
  )
}

/**
 * 한 판의 묶음 줄. 묶음마다 제목 줄과 한 줄이나 두 줄로 놓은 컨텐츠 타일이다.
 *
 * @example <ContentGroups list={list} />
 */
export function ContentGroups({ list }: { readonly list: ContentList }) {
  return (
    <TileGroups>
      {list.groups.map((group) => (
        <TileGroup
          key={group.category ?? 'uncategorized'}
          label={group.label}
          count={group.count === null ? null : `${group.count.completed}/${group.count.total}`}
          tiles={group.items.map((item) => (
            <ContentTile key={`${item.section}:${item.content.contentKey ?? item.content.apiName}`} item={item} list={list} />
          ))}
        />
      ))}
    </TileGroups>
  )
}

/** 판 머리. 일일 · 주간은 캐릭터, 공유는 메이플 ID 다 */
export type ContentCardHeadView =
  | ({ readonly kind: 'character' } & CharacterCardHeadView)
  | { readonly kind: 'mapleId'; readonly name: string; readonly members: readonly string[] }

/** 메이플 ID 판의 머리. 별칭과 그 아래 `캐릭터 n명 · 이름들` 이다 */
export function MapleIdCardHead({ name, members }: { readonly name: string; readonly members: readonly string[] }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate text-sm font-bold text-text">{name}</span>
      <span className="truncate text-xs text-text-subtle">{`캐릭터 ${members.length}명 · ${members.join(', ')}`}</span>
    </div>
  )
}
