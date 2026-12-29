import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { createContext, useContext, type ReactNode } from 'react'

import { cropBackground } from '../../lib/image-crop'
import { imageSrc } from '../../lib/image-ref'
import { RowArt } from '../atoms/RowArt'

/** 그림은 위에서 보이고 아래로 흐려진다. 이름이 아래에 있어 이름 뒤가 어두워야 읽힌다 */
const TILE_FADE = 'linear-gradient(to bottom, #000 0%, #000 22%, transparent 80%, transparent 100%)'
/** 오른쪽 위 글자 뒤만 어둡게 하는 그늘. 없으면 흐리지 않은 밝은 그림 위에서 흰 숫자가 읽히지 않는다 */
const META_SHADE = 'radial-gradient(ellipse 90px 46px at 100% 0%, rgb(0 0 0 / 0.7) 0%, rgb(0 0 0 / 0) 100%)'
const TEXT_SHADOW = 'text-shadow-[0_1px_3px_rgb(0_0_0/0.9)]'

/** 안의 타일을 줄로 그리는가. 좁은 폭의 스케줄러가 켠다 */
const RowsContext = createContext(false)

/**
 * 안의 스케줄 타일을 높이 56 의 그림 줄로 그리는 영역. 좁은 폭의 스케줄러가 앱 카드처럼 한 줄에 하나씩 놓는다.
 *
 * @example <ScheduleRows><ContentGroups list={list} /></ScheduleRows>
 */
export function ScheduleRows({ children }: { readonly children: ReactNode }) {
  return <RowsContext.Provider value>{children}</RowsContext.Provider>
}

/** 타일을 줄로 그리는 영역 안인가. 줄은 타일 그림 대신 관리 창 줄과 같은 카드 그림을 깐다 */
export function useScheduleRows(): boolean {
  return useContext(RowsContext)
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
 * 스케줄러 판의 136 × 74 그림 타일. 오른쪽 위에 숫자 글자(`meta`), 왼쪽 아래에 이름(`children`)을 둔다.
 *
 * 그림은 흐리지 않고 오른쪽 위 글자 뒤에만 그늘을 깐다. 완료 타일만 왼쪽 위에 `완료` 로 읽히는 `CLEAR` 를 두고 그림과 글자를 흐린다.
 * 완료 아닌 타일은 표시가 없어서 남은 일이 또렷하다. `action` 을 주면 타일 전체가 버튼이고, `onPress` 가 없으면 누를 수 없다.
 *
 * `ScheduleRows` 안에서는 높이 56 의 그림 줄이다. 이름은 왼쪽, 숫자 글자는 오른쪽이고, 완료 줄은 그림과 글자를 흐리고 오른쪽 끝에
 * `CLEAR` 를 둔다.
 *
 * @example <ScheduleTile art={{ image, crop }} complete meta={<TileNumber value="14" unit="/14" />}>{name}</ScheduleTile>
 * @example <ScheduleTile art={portrait} complete={false} meta={party} action={{ label: '스우 파티 설정', onPress: open }}>{name}</ScheduleTile>
 */
export function ScheduleTile({
  art,
  complete,
  mark = true,
  meta,
  children,
  action,
}: {
  /** 바탕 그림. 서버가 타일 모양으로 자른 그림이고, 없으면 관리 창 줄과 같은 카드 그림과 자리다. `null` 이면 그림 없는 타일이다 */
  readonly art: { readonly image: ImageAssetRef | null; readonly crop: ImageCrop } | null
  readonly complete: boolean
  /** 완료에 `CLEAR` 를 다는가. 점수에 상한이 없는 지하 수로는 흐리기만 한다 */
  readonly mark?: boolean
  readonly meta: ReactNode
  readonly children: ReactNode
  readonly action?: { readonly label: string; readonly onPress?: () => void }
}) {
  const rows = useScheduleRows()
  const clear = complete && mark
  if (rows) {
    const row = (
      <>
        {art?.image == null ? null : <RowArt image={art.image} crop={art.crop} dim={complete} />}
        <span className="relative flex h-full items-center gap-2 px-[11px]">
          <span className={`flex min-w-0 flex-1 flex-col ${complete ? 'opacity-45' : ''}`}>{children}</span>
          <span className={`flex shrink-0 items-center gap-2 ${complete ? 'opacity-45' : ''}`}>{meta}</span>
          {clear ? (
            <span role="img" aria-label="완료" className={`shrink-0 font-clear text-base font-bold text-media-clear ${TEXT_SHADOW}`}>
              CLEAR
            </span>
          ) : null}
        </span>
      </>
    )
    const rowFrame = 'relative block h-14 w-full overflow-hidden rounded-xl bg-media-surface text-left'
    if (action === undefined) return <div className={rowFrame}>{row}</div>
    return (
      <button
        type="button"
        disabled={action.onPress === undefined}
        onClick={action.onPress}
        aria-label={action.label}
        className={`${rowFrame} transition-transform active:scale-[.985] disabled:active:scale-100`}
      >
        {row}
      </button>
    )
  }
  const content = (
    <>
      {art?.image == null ? null : (
        <>
          <span
            aria-hidden="true"
            className={complete ? 'absolute inset-0 opacity-[.14]' : 'absolute inset-0'}
            style={{ backgroundImage: `url("${imageSrc(art.image)}")`, ...cropBackground(art.crop), maskImage: TILE_FADE, WebkitMaskImage: TILE_FADE }}
          />
          <span aria-hidden="true" className="absolute inset-0" style={{ background: META_SHADE }} />
        </>
      )}
      <span className={`absolute inset-0 flex flex-col justify-between px-[7px] py-1.5 ${complete ? 'opacity-45' : ''}`}>
        <span className="flex min-h-[23px] items-center justify-end gap-2">{meta}</span>
        <span className="flex min-w-0 flex-col">{children}</span>
      </span>
      {clear ? (
        <span role="img" aria-label="완료" className={`absolute top-2.5 left-[13px] font-clear text-base font-bold text-media-clear ${TEXT_SHADOW}`}>
          CLEAR
        </span>
      ) : null}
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
  // 줄은 앱 카드의 이름 크기다. 타일보다 넓어 한 단 크게 쓴다.
  const rows = useScheduleRows()
  const tone = muted ? (rows ? 'text-xs text-media-ink-muted' : 'text-11 text-media-ink-muted') : rows ? 'text-sm font-bold text-media-ink' : 'text-xs font-semibold text-media-ink'
  return (
    <span className="flex min-w-0 items-center gap-1">
      {lead}
      <span className={`min-w-0 truncate ${tone} ${TEXT_SHADOW}`}>{children}</span>
    </span>
  )
}
