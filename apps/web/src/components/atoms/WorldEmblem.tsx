import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import { imageSrc, widthAtHeight } from '../../lib/image-ref'

/**
 * 월드 엠블럼. 높이를 주고 폭은 그림의 비율을 따른다. `width` 를 주면 그 폭의 자리에 가운데로 넣고, 엠블럼이 없는 월드(스페셜)도 자리를
 * 비워 둔다. 이름이 칸마다 같은 자리에서 시작하게 하려는 것이다.
 *
 * @example <WorldEmblem worldKey={row.worldKey} height={15} width={14} />
 */
export function WorldEmblem({
  worldKey,
  height,
  width,
}: {
  readonly worldKey: string | null | undefined
  readonly height: number
  readonly width?: number
}) {
  const emblem = worldEmblemUrl(worldKey)
  if (emblem === null) return width === undefined ? null : <span aria-hidden="true" className="shrink-0" style={{ width, height }} />
  return (
    <img
      src={imageSrc(emblem)}
      alt={worldNameOf(worldKey, '')}
      className="shrink-0 object-contain"
      style={{ height, width: width ?? widthAtHeight(emblem, height) }}
    />
  )
}
