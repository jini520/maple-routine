import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'

import { cropBackground } from '../../lib/image-crop'
import { imageSrc } from '../../lib/image-ref'

/** 그림은 위에서 보이고 아래로 흐려진다. 이름이 아래에 있어 이름 뒤가 어두워야 읽힌다 */
const TILE_FADE = 'linear-gradient(to bottom, #000 0%, #000 22%, transparent 80%, transparent 100%)'
const TEXT_SHADOW = 'text-shadow-[0_1px_3px_rgb(0_0_0/0.9)]'

/** 오른쪽 위 모서리. `label` 은 글자로 쓰지 않는 상태(`완료` · `진행 중`)를 읽어 주는 이름이다 */
export interface TileMark {
  readonly tone: 'complete' | 'active'
  readonly label: string
}

/**
 * 타일 오른쪽 위의 숫자 글자. 숫자를 위젯 큰 값으로, 뒤의 단위(`/14` · `점` · `층` · `인`)를 작은 흐린 글자로 쓴다.
 *
 * @example <TileNumber value="7" unit="/14" />
 */
export function TileNumber({ value, unit }: { readonly value: string; readonly unit: string }) {
  return (
    <span className="flex items-baseline gap-px whitespace-nowrap tabular-nums">
      <span className={`text-base font-bold text-media-ink ${TEXT_SHADOW}`}>{value}</span>
      <span className={`text-11 text-media-ink-muted ${TEXT_SHADOW}`}>{unit}</span>
    </span>
  )
}

/**
 * 타일 오른쪽 위의 흐린 글자. `진행 불가` · `마감` 이다.
 *
 * @example <TileWord label="마감" />
 */
export function TileWord({ label }: { readonly label: string }) {
  return <span className={`text-11 font-bold whitespace-nowrap text-media-ink-muted ${TEXT_SHADOW}`}>{label}</span>
}

/**
 * 스케줄러 판의 136 × 74 그림 타일. 오른쪽 위에 숫자 글자(`meta`), 왼쪽 아래에 이름(`children`)을 두고, 상태는 오른쪽 위 모서리로 보인다.
 *
 * 완료 타일은 그림과 글자를 흐린다. 시작 안함은 표시가 없어서 남은 일이 가장 또렷하다. 모서리가 숫자 끝을 가려도 숫자 자리는 옮기지
 * 않는다. 옮기면 상태가 바뀔 때마다 숫자가 움직인다. `action` 을 주면 타일 전체가 버튼이고, `onPress` 가 없으면 누를 수 없다.
 *
 * @example <ScheduleTile art={{ image, crop }} mark={{ tone: 'complete', label: '완료' }} meta={<TileNumber value="14" unit="/14" />}>{name}</ScheduleTile>
 * @example <ScheduleTile art={portrait} mark={null} meta={party} action={{ label: '스우 파티 설정', onPress: open }}>{name}</ScheduleTile>
 */
export function ScheduleTile({
  art,
  mark,
  meta,
  children,
  action,
}: {
  /** 바탕 그림. 서버가 타일 모양으로 자른 그림이고, 없으면 관리 창 줄과 같은 카드 그림과 자리다. `null` 이면 그림 없는 타일이다 */
  readonly art: { readonly image: ImageAssetRef | null; readonly crop: ImageCrop } | null
  readonly mark: TileMark | null
  readonly meta: ReactNode
  readonly children: ReactNode
  readonly action?: { readonly label: string; readonly onPress?: () => void }
}) {
  const complete = mark?.tone === 'complete'
  const content = (
    <>
      {art?.image == null ? null : (
        <span
          aria-hidden="true"
          className={`absolute inset-0 ${complete ? 'opacity-[.14]' : 'opacity-50'}`}
          style={{ backgroundImage: `url("${imageSrc(art.image)}")`, ...cropBackground(art.crop), maskImage: TILE_FADE, WebkitMaskImage: TILE_FADE }}
        />
      )}
      <span className={`absolute inset-0 flex flex-col justify-between px-[7px] py-1.5 ${complete ? 'opacity-45' : ''}`}>
        <span className="flex min-h-[23px] items-center justify-end gap-2">{meta}</span>
        <span className="flex min-w-0 flex-col">{children}</span>
      </span>
      {mark === null ? null : (
        <span role="img" aria-label={mark.label} className="absolute top-0 right-0 size-6">
          <span className={`absolute inset-0 [clip-path:polygon(0_0,100%_0,100%_100%)] ${complete ? 'bg-media-done-ink' : 'bg-third'}`} />
          {complete ? (
            <Check aria-hidden="true" size={10} strokeWidth={3} className="absolute top-[3px] right-[3px] text-white" />
          ) : (
            <span className="absolute top-[5px] right-[5px] size-[5px] rounded-full bg-white" />
          )}
        </span>
      )}
    </>
  )
  const frame = 'relative block h-[74px] w-[136px] shrink-0 overflow-hidden rounded-xl bg-media-surface text-left'
  if (action === undefined) return <div className={frame}>{content}</div>
  return (
    <button
      type="button"
      disabled={action.onPress === undefined}
      onClick={action.onPress}
      aria-label={action.label}
      className={`${frame} transition-transform active:scale-[.985] disabled:active:scale-100`}
    >
      {content}
    </button>
  )
}

/**
 * 타일 이름 한 줄. 넘치면 말줄임표다. 앞에 지역 아이콘이나 난이도 배지(`lead`)를 붙인다.
 *
 * @example <TileNameLine lead={<DifficultyBadge difficulty="hard" size="xs" />}>스우</TileNameLine>
 */
export function TileNameLine({ lead = null, muted = false, children }: { readonly lead?: ReactNode; readonly muted?: boolean; readonly children: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      {lead}
      <span className={`min-w-0 truncate ${muted ? 'text-11 text-media-ink-muted' : 'text-xs font-semibold text-media-ink'} ${TEXT_SHADOW}`}>{children}</span>
    </span>
  )
}
