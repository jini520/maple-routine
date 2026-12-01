import type { ContentArt } from '@maple-routine/core/features/content-scheduler/content-art'
import type { ContentBadge, ContentBadgeTone } from '@maple-routine/core/features/content-scheduler/content-status'

import { cropBackground } from '../../lib/image-crop'
import { imageSrc } from '../../lib/image-ref'
import { CheckBox } from '../atoms/CheckBox'

/** 그림은 왼쪽에서 보이고 이름 뒤에서 흐려져 배지 자리에서 사라진다. 앱 카드의 덧칠 끝점과 같다 */
const ART_FADE = 'linear-gradient(to right, #000 0%, #000 38%, transparent 76%, transparent 100%)'

/** 상태의 뜻을 그림 카드 위의 배지 색으로. 완료는 today 의 `완료` 와 같은 초록이다 */
const BADGE_CLASS: Record<ContentBadgeTone, string> = {
  idle: 'bg-media-surface-2 text-media-ink-muted',
  active: 'bg-media-surface-2 text-media-ink',
  done: 'bg-media-done text-media-done-ink',
  count: 'bg-third-tint text-third-ink',
}

/**
 * 컨텐츠 상태 배지. 앱 카드와 같은 상태(`content-status.ts`)를 웹의 그림 카드 색으로 그린다.
 *
 * @example <ContentStatusBadge badge={{ label: '완료', tone: 'done' }} />
 */
export function ContentStatusBadge({ badge }: { readonly badge: ContentBadge }) {
  return (
    <span className={`shrink-0 rounded-full px-2 py-[3px] text-chip font-bold whitespace-nowrap tabular-nums ${BADGE_CLASS[badge.tone]}`}>{badge.label}</span>
  )
}

/**
 * 컨텐츠 줄. 56 높이의 어두운 그림 카드 위 한 줄에 지역 아이콘 · 이름, 진행률 바, 오른쪽 끝 배지를 둔다. 앱의 `ContentCardFrame` 자리다.
 *
 * 컨텐츠 관리 줄(`checked` 를 준 줄)은 바와 배지 대신 체크를 두고, 꺼진 줄은 그림과 아이콘을 흐린다. 켜진 줄만 또렷해 무엇을 골랐는지
 * 한눈에 보인다.
 *
 * @example <ContentRow name={status.name} art={contentArtOf(key)} badge={status.badge} progress={status.progress} />
 * @example <ContentRow name={displayName} art={contentArtOf(entry.key)} checked={tracked} />
 */
export function ContentRow({
  name,
  art,
  badge = null,
  progress = null,
  checked,
}: {
  readonly name: string
  /** 그림 카드의 그림. `null` 이면 그림 없는 카드다(표에 없는 컨텐츠) */
  readonly art: ContentArt | null
  readonly badge?: ContentBadge | null
  readonly progress?: { readonly now: number; readonly max: number } | null
  /** 관리 줄의 체크. 주지 않으면 스케줄러 줄이다 */
  readonly checked?: boolean
}) {
  const managing = checked !== undefined
  const dim = managing && !checked
  const percent = progress === null || progress.max <= 0 ? null : Math.min((progress.now / progress.max) * 100, 100)
  return (
    <div className="relative h-14 overflow-hidden rounded-xl bg-media-surface">
      {art?.source == null ? null : (
        <span
          aria-hidden="true"
          className={`absolute inset-0 ${dim ? 'opacity-20' : 'opacity-50'}`}
          style={{ backgroundImage: `url("${imageSrc(art.source)}")`, ...cropBackground(art.crop), maskImage: ART_FADE, WebkitMaskImage: ART_FADE }}
        />
      )}
      <div className={`relative flex h-full items-center px-[11px] ${managing ? 'gap-2' : 'gap-2.5'}`}>
        <div className={`flex min-w-0 items-center gap-1.5 ${managing ? 'flex-1' : ''}`}>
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
        {managing ? (
          <CheckBox checked={checked} size={22} onMedia />
        ) : (
          <>
            {percent === null ? (
              <span className="flex-1" />
            ) : (
              <span
                role="progressbar"
                aria-valuenow={progress?.now}
                aria-valuemin={0}
                aria-valuemax={progress?.max}
                className="h-1.5 min-w-px flex-1 overflow-hidden rounded-full bg-media-surface-2"
              >
                <span className="block h-full rounded-full bg-third" style={{ width: `${percent}%` }} />
              </span>
            )}
            {badge === null ? null : <ContentStatusBadge badge={badge} />}
          </>
        )}
      </div>
    </div>
  )
}
