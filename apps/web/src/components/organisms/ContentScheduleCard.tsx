import { contentArtOf, contentTileArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import type { ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'
import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { contentTileOf } from '@maple-routine/core/features/content-scheduler/content-tile'

import { imageSrc } from '../../lib/image-ref'
import { ScheduleTile, TileNameLine, TileNumber, TileWord, useScheduleRows } from '../molecules/ScheduleTile'
import { TileGroup, TileGroups, type CharacterCardHeadView } from './ScheduleCard'

function ContentTile({ item, list }: { readonly item: ScheduledContent; readonly list: ContentList }) {
  const tile = contentTileOf(item, list)
  // 줄은 관리 창 줄과 같은 카드 그림이다. 타일 그림은 타일 모양으로 자른 것이라 넓은 줄에 맞지 않는다.
  const rows = useScheduleRows()
  const art = tile.illustrated ? (rows ? contentArtOf(item.content.contentKey) : contentTileArtOf(item.content.contentKey)) : null
  const icon =
    art?.iconUrl == null ? null : <img src={imageSrc(art.iconUrl)} alt="" aria-hidden="true" className="size-4 shrink-0 rounded-[3.2px] object-contain" />
  return (
    <ScheduleTile
      art={art === null ? null : { image: art.source, crop: art.crop }}
      complete={tile.complete}
      mark={tile.marked}
      meta={tile.word !== null ? <TileWord label={tile.word} /> : tile.number === null ? null : <TileNumber {...tile.number} />}
    >
      {tile.region === null ? (
        <TileNameLine lead={icon}>{tile.title}</TileNameLine>
      ) : (
        <>
          <TileNameLine lead={icon} muted>
            {tile.region}
          </TileNameLine>
          <TileNameLine>{tile.title}</TileNameLine>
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
