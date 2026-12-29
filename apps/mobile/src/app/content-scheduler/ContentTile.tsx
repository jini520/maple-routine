/**
 * 컨텐츠 타일. 이름 · 글자 · 완료는 core 의 `contentTileOf` 가 정하고, 웹 타일도 같은 값을 읽는다.
 *
 * @example <ContentTile item={item} list={list} />
 */
import { contentTileArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import type { ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'
import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { contentTileOf } from '@maple-routine/core/features/content-scheduler/content-tile'
import { useTileImagesReady } from '@maple-routine/core/features/game-data/sync'
import { Image } from 'react-native'

import { ScheduleTile, TileNameLine, TileNumber, TileWord } from './ScheduleTile'

export interface ContentTileProps {
  item: ScheduledContent
  /** 항목이 든 목록. 진행 불가를 가를 레벨과 마감한 key 를 읽는다 */
  list: Pick<ContentList, 'characterLevel' | 'closedKeys'>
}

export function ContentTile({ item, list }: ContentTileProps): React.JSX.Element {
  useTileImagesReady()
  const tile = contentTileOf(item, list)
  const art = tile.illustrated ? contentTileArtOf(item.content.contentKey) : null
  const icon =
    art?.iconUrl == null ? null : <Image source={art.iconUrl} aria-hidden resizeMode="contain" className="h-4 w-4 shrink-0 rounded-[3.2px]" />
  return (
    <ScheduleTile
      art={art === null ? null : { image: art.source, crop: art.crop }}
      complete={tile.complete}
      marked={tile.marked}
      meta={tile.word !== null ? <TileWord label={tile.word} /> : tile.number !== null && <TileNumber {...tile.number} />}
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
