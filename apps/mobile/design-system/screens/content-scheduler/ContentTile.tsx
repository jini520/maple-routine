/**
 * 컨텐츠 타일의 브라우저 판. 이름 · 글자 · 완료는 앱과 같은 core 의 `contentTileOf` 가 정한다
 */
import { contentTileArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { contentTileOf } from '@maple-routine/core/features/content-scheduler/content-tile'

import type { ContentTileProps } from '../../../src/app/content-scheduler/ContentTile'
import { imageUri } from '../../image'
import { ScheduleTile, TileNameLine, TileNumber, TileWord } from './ScheduleTile'

/**
 * 컨텐츠 하나의 타일
 * @example <ContentTile item={item} list={list} />
 */
export function ContentTile({ item, list }: ContentTileProps): React.JSX.Element {
  const tile = contentTileOf(item, list)
  const art = tile.illustrated ? contentTileArtOf(item.content.contentKey) : null
  const icon =
    art?.iconUrl == null ? null : (
      <img aria-hidden alt="" src={imageUri(art.iconUrl)} className="shrink-0 rounded-[3.2px]" style={{ width: 16, height: 16, objectFit: 'contain' }} />
    )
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
