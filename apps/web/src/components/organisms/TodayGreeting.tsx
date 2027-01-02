'use client'

import { SHEET_FRAMES } from '@maple-routine/core/features/figure-motion/steps'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import type { RepresentativeView } from '@maple-routine/core/features/today/view-model'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'

import { useFrame } from '../../frame/use-frame'
import { dailyCountdownTiles, weeklyCountdownTiles } from '../../lib/countdown'
import { useNowMs } from '../../lib/use-now'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { CountdownTiles } from '../molecules/CountdownTiles'
import { RepresentativeFigure } from '../molecules/RepresentativeFigure'

const EXP_BAR_WIDTH = 220

/**
 * 전신 그림 칸. 누르면 `대표 캐릭터 동작` 창이 열리고, 마우스를 올리면 칸 뒤에 옅은 바탕이 깔린다. 그림은 누름을 받지 않는다. 휘두르는
 * 무기가 글자 위로 나가서, 그림이 누름을 받으면 글자 쪽을 눌러도 창이 열린다. 실루엣이 서 있으면(조회 불가 · 얼굴 모름) 누를 수 없다
 */
function FigureSpot({ view, onOpenMotion }: { readonly view: RepresentativeView; readonly onOpenMotion: () => void }) {
  const imageUrl = view.unavailable ? null : view.imageUrl
  const figure = (
    <RepresentativeFigure name={view.name} imageUrl={imageUrl} motion={view.motion} prefetchAfterReady={SHEET_FRAMES} />
  )
  if (imageUrl === null) return figure
  return (
    <button type="button" aria-label="대표 캐릭터 동작" onClick={onOpenMotion} className="group relative shrink-0">
      <span aria-hidden="true" className="absolute -inset-x-1 -inset-y-1.5 rounded-[20px] group-hover:bg-hover" />
      {figure}
    </button>
  )
}

/** EXP 알약. 바는 경험치 비율만큼 채우고 숫자는 소수 셋째 자리까지다. 중간 폭에서는 줄이 좁으면 바가 60 까지 줄어든다 */
function ExpPill({ rate }: { readonly rate: number }) {
  return (
    <span className="flex min-w-0 shrink items-center gap-2.5 rounded-full bg-panel px-3.5 py-2">
      <span className="text-xs text-text-muted">EXP</span>
      <span
        role="progressbar"
        aria-label="경험치"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rate}
        className="h-2 min-w-[60px] shrink overflow-hidden rounded-full bg-hover"
        style={{ width: EXP_BAR_WIDTH }}
      >
        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, rate))}%` }} />
      </span>
      <span className="text-sm font-bold text-text tabular-nums">{`${rate.toFixed(3)}%`}</span>
    </span>
  )
}

/** 넓은 폭 인사 줄 오른쪽의 일일 · 주간 숫자 타일. 1초마다 바뀌어, 시계를 이 칸에만 두고 인사 줄 전체를 다시 그리지 않는다 */
function ResetTiles({ dailyResetAtMs, weeklyResetAtMs }: { readonly dailyResetAtMs: number; readonly weeklyResetAtMs: number }) {
  const nowMs = useNowMs(1000)
  return (
    <div className="flex shrink-0 items-end gap-[38px]">
      <CountdownTiles shape="greeting" label="일일 초기화까지" tiles={dailyCountdownTiles(dailyResetAtMs - nowMs)} />
      <CountdownTiles shape="greeting" label="주간 초기화까지" tiles={weeklyCountdownTiles(weeklyResetAtMs - nowMs)} />
    </div>
  )
}

/**
 * today 의 인사 줄. 왼쪽에 대표 캐릭터의 전신 그림과 이름 · 길드 · 레벨 · EXP, 오른쪽에 일일 · 주간 초기화까지 남은 시간의 숫자 타일이다.
 * 타일은 1초마다 바뀐다. 중간 폭은 타일을 초기화까지 카드로 떼어 내고 높이를 내용에 맞추며, 줄이 좁으면 EXP 알약이 레벨 아래로
 * 내려간다. 전신 그림은 고른 동작으로 움직이고, 누르면 `대표 캐릭터 동작` 창을 연다. 조회할 수 없는 캐릭터는 흰 실루엣이 서고
 * EXP 알약 대신 `조회 불가` 알약이다. 추적 캐릭터가 없으면 그 사실을 한 줄로 알린다. 넥슨이 점검 중이라 EXP 를 받지 못했으면 EXP 알약
 * 자리에, 이름도 모르면 그 한 줄 자리에 언제 채워지는지 적는다.
 *
 * @example <TodayGreeting representative={view.representative} awaitsInfo={view.awaitsRepresentativeInfo} fetchedAt={fetchedAt} dailyResetAtMs={view.resets.daily.atMs} weeklyResetAtMs={view.resets.weekly.atMs} onOpenMotion={openMotion} />
 */
export function TodayGreeting({
  representative,
  awaitsInfo,
  fetchedAt,
  dailyResetAtMs,
  weeklyResetAtMs,
  onOpenMotion,
}: {
  readonly representative: RepresentativeView | null
  /** 넥슨이 점검 중이라 대표 캐릭터의 이름이나 EXP 를 받지 못했는가 */
  readonly awaitsInfo: boolean
  readonly fetchedAt: string | null
  readonly dailyResetAtMs: number
  readonly weeklyResetAtMs: number
  /** 전신 그림 칸을 눌렀을 때 */
  readonly onOpenMotion: () => void
}) {
  const tiles = useFrame() === 'wide'
  const stamp = formatFetchedAt(fetchedAt)
  return (
    <div className={`flex items-center gap-[22px] pl-1.5 ${tiles ? 'h-[210px] pt-11 pb-[50px]' : 'py-6'}`}>
      {representative === null ? null : <FigureSpot view={representative} onOpenMotion={onOpenMotion} />}
      <div className={`flex min-w-0 flex-col gap-1.5 ${tiles ? '' : 'flex-1'}`}>
        <p className="text-xs text-text-subtle">{stamp === '' ? 'today' : `today · ${stamp}`}</p>
        {representative === null ? (
          <p className="text-sm text-text-muted">{awaitsInfo ? MAINTENANCE_CHARACTER_TEXT : '추적 중인 캐릭터가 없습니다'}</p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <WorldEmblem worldKey={representative.worldKey} height={24} />
              <p className="truncate text-2xl font-bold text-text">{representative.name}</p>
              {typeof representative.guildName === 'string' ? (
                <span className="shrink-0 text-sm text-text-muted">{representative.guildName}</span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-x-[13px] gap-y-1.5">
              <span className="shrink-0 text-sm whitespace-pre text-text-muted">
                {representative.jobClass === undefined ? `Lv. ${representative.level}` : `Lv. ${representative.level}  ${representative.jobClass}`}
              </span>
              {representative.unavailable ? (
                <span className="rounded-full bg-rise-soft px-3.5 py-2 text-xs font-bold text-rise">조회 불가</span>
              ) : representative.expRate !== undefined ? (
                <ExpPill rate={representative.expRate} />
              ) : awaitsInfo ? (
                <span className="rounded-full bg-panel px-3.5 py-2 text-xs text-text-muted">{MAINTENANCE_CHARACTER_TEXT}</span>
              ) : null}
            </div>
          </>
        )}
      </div>
      {tiles ? (
        <>
          <div className="flex-1" />
          <ResetTiles dailyResetAtMs={dailyResetAtMs} weeklyResetAtMs={weeklyResetAtMs} />
        </>
      ) : null}
    </div>
  )
}
