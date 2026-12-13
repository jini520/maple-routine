import type { ContentArt } from '@maple-routine/core/features/content-scheduler/content-art'

import { imageSrc } from '../../lib/image-ref'
import { CheckBox } from '../atoms/CheckBox'
import { RowArt } from '../atoms/RowArt'

/**
 * 컨텐츠 관리 창의 줄. 56 높이의 어두운 그림 카드 위 한 줄에 지역 아이콘 · 이름, 오른쪽 끝 체크를 둔다. 앱의 `ContentCardFrame` 자리다.
 *
 * 꺼진 줄은 그림과 아이콘을 흐린다. 켜진 줄만 또렷해 무엇을 골랐는지 한눈에 보인다.
 *
 * @example <ContentRow name={displayName} art={contentArtOf(entry.key)} checked={tracked} />
 */
export function ContentRow({
  name,
  art,
  checked,
}: {
  readonly name: string
  /** 그림 카드의 그림. `null` 이면 그림 없는 카드다(표에 없는 컨텐츠) */
  readonly art: ContentArt | null
  readonly checked: boolean
}) {
  const dim = !checked
  return (
    <div className="relative h-14 overflow-hidden rounded-xl bg-media-surface">
      {art === null ? null : <RowArt image={art.source} crop={art.crop} dim={dim} />}
      <div className="relative flex h-full items-center gap-2 px-[11px]">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {art?.iconUrl == null ? null : (
            <img
              src={imageSrc(art.iconUrl)}
              alt=""
              aria-hidden="true"
              className={`size-[22px] shrink-0 rounded-[4.4px] object-contain ${dim ? 'opacity-50' : ''}`}
            />
          )}
          <span className="min-w-0 truncate text-sm font-bold text-media-ink text-shadow-[0_1px_3px_rgb(0_0_0/0.9)]">{name}</span>
        </div>
        <CheckBox checked={checked} size={22} onMedia />
      </div>
    </div>
  )
}
