'use client'

import { SHEET_FRAMES } from '@maple-routine/core/features/figure-motion/steps'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import type { RepresentativeView } from '@maple-routine/core/features/today/view-model'

import { WorldEmblem } from '../atoms/WorldEmblem'
import { FIGURE_HEIGHT, FIGURE_WIDTH, RepresentativeFigure } from '../molecules/RepresentativeFigure'

/** 카드의 전신 그림 높이. 앱 대표 캐릭터 위젯과 같은 76 이다 */
const CARD_FIGURE_HEIGHT = 76
const CARD_FIGURE_SCALE = CARD_FIGURE_HEIGHT / FIGURE_HEIGHT

/** 인사 줄의 전신 그림(128 × 116)을 앱 카드 크기로 줄인 것. 그림의 자르기와 움직임은 인사 줄과 같다 */
function CardFigure({ view, imageUrl }: { readonly view: RepresentativeView; readonly imageUrl: string | null }) {
  return (
    <span className="relative block shrink-0" style={{ width: FIGURE_WIDTH * CARD_FIGURE_SCALE, height: CARD_FIGURE_HEIGHT }}>
      <span className="absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${CARD_FIGURE_SCALE})` }}>
        <RepresentativeFigure name={view.name} imageUrl={imageUrl} motion={view.motion} prefetchAfterReady={SHEET_FRAMES} />
      </span>
    </span>
  )
}

/** EXP 띠. 조회할 수 없으면 보여 줄 EXP 가 없어 띠째 없다. 굳은 바가 서 있으면 지금의 진행도로 읽힌다 */
function ExpBand({ rate }: { readonly rate: number }) {
  return (
    <span className="flex items-center gap-2 rounded-xl bg-field px-2.5 py-1.5">
      <span className="text-xs text-text-muted">EXP</span>
      <span
        role="progressbar"
        aria-label="경험치"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rate}
        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-hover"
      >
        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, rate))}%` }} />
      </span>
      <span className="text-xs font-bold text-text tabular-nums">{`${rate.toFixed(3)}%`}</span>
    </span>
  )
}

/**
 * 좁은 폭 today 의 대표 캐릭터 카드. 앱 대표 캐릭터 위젯과 같이 왼쪽에 전신 그림(84 × 76), 오른쪽에 월드 엠블럼 · 이름 · 길드와 레벨 · 직업,
 * 그 아래 EXP 띠다. 전신 그림을 누르면 `대표 캐릭터 동작` 창을 연다. 조회할 수 없으면 실루엣이 서고 EXP 띠 대신 `조회 불가` 배지다. 추적
 * 캐릭터가 없으면 그 사실을 한 줄로 알린다. 넥슨이 점검 중이라 EXP 를 받지 못했으면 EXP 띠 자리에, 이름도 모르면 카드에 언제 채워지는지 적는다.
 *
 * @example <RepresentativeWidget representative={view.representative} awaitsInfo={view.awaitsRepresentativeInfo} onOpenMotion={openMotion} />
 */
export function RepresentativeWidget({
  representative,
  awaitsInfo,
  onOpenMotion,
}: {
  readonly representative: RepresentativeView | null
  /** 넥슨이 점검 중이라 대표 캐릭터의 이름이나 EXP 를 받지 못했는가 */
  readonly awaitsInfo: boolean
  readonly onOpenMotion: () => void
}) {
  if (representative === null) {
    return (
      <section aria-label="대표 캐릭터" className="rounded-[24px] bg-panel px-[19px] py-[18px]">
        <p className="text-xs text-text-muted">{awaitsInfo ? MAINTENANCE_CHARACTER_TEXT : '추적 중인 캐릭터가 없습니다'}</p>
      </section>
    )
  }
  const imageUrl = representative.unavailable ? null : representative.imageUrl
  return (
    <section aria-label="대표 캐릭터" className="flex items-center gap-4 rounded-[24px] bg-panel px-4 py-3.5">
      {/* 실루엣은 멈춰 서 있어 고른 동작을 보여 줄 수 없다. 그래서 누를 곳이 없다. */}
      {imageUrl === null ? (
        <CardFigure view={representative} imageUrl={imageUrl} />
      ) : (
        <button type="button" aria-label="대표 캐릭터 동작" onClick={onOpenMotion} className="group relative shrink-0">
          <span aria-hidden="true" className="absolute -inset-1 rounded-[16px] group-hover:bg-hover" />
          <CardFigure view={representative} imageUrl={imageUrl} />
        </button>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1">
            <WorldEmblem worldKey={representative.worldKey} height={15} />
            <span className="truncate text-sm font-bold text-text">{representative.name}</span>
            {typeof representative.guildName === 'string' ? <span className="shrink-0 text-xs text-text-muted">{representative.guildName}</span> : null}
          </span>
          <span className="truncate text-xs whitespace-pre text-text-muted">
            {representative.jobClass === undefined ? `Lv. ${representative.level}` : `Lv. ${representative.level}  ${representative.jobClass}`}
          </span>
        </div>
        {representative.unavailable ? null : representative.expRate !== undefined ? (
          <ExpBand rate={representative.expRate} />
        ) : awaitsInfo ? (
          <span className="rounded-xl bg-field px-2.5 py-1.5 text-11 text-text-muted">{MAINTENANCE_CHARACTER_TEXT}</span>
        ) : null}
      </div>
      {representative.unavailable ? (
        <span className="shrink-0 self-start rounded-full bg-rise-soft px-2 py-px text-xs font-bold text-rise">조회 불가</span>
      ) : null}
    </section>
  )
}
