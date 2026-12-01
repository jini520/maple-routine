'use client'

import type { RepresentativeView } from '@maple-routine/core/features/today/view-model'
import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { FIGURE_BOX, figureCropStyle } from '@maple-routine/core/lib/figure-crop'

import { dailyCountdownTiles, weeklyCountdownTiles, type CountdownTile } from '../../lib/countdown'
import { imageSrc } from '../../lib/image-ref'
import { useNowMs } from '../../lib/use-now'
import { WorldEmblem } from '../atoms/WorldEmblem'

/** 전신 그림 자리. 시안의 128 × 116 이다 */
const FIGURE_WIDTH = 128
const FIGURE_HEIGHT = 116
const FIGURE_SCALE = FIGURE_HEIGHT / FIGURE_BOX.height
/** 칸을 아래로 내리는 거리(그림 px). 넥슨 그림의 캐릭터는 칸 바닥에 붙어 서서, 칸 그대로면 머리 위만 빈다. 앱 대표 카드와 같은 값이다 */
const FIGURE_DROP = 10
/** 칸 폭(116 × 배율)을 그림 자리 폭(128)에 맞추느라 양옆으로 비켜 놓는 거리 */
const SIDE_SHIFT = (FIGURE_BOX.width * FIGURE_SCALE - FIGURE_WIDTH) / 2
const EXP_BAR_WIDTH = 220

/** 넥슨 전신 그림이나 흰 실루엣을 칸 크기로 줄여 세운 그림. 자리째 좌우를 뒤집어 캐릭터가 오른쪽 글자를 바라본다 */
function Figure({ view }: { readonly view: RepresentativeView }) {
  const silhouette = unknownCharacterAsset()
  const known = !view.unavailable
  const crop = figureCropStyle(FIGURE_SCALE, known)
  const src = known ? view.imageUrl : silhouette === null ? null : imageSrc(silhouette)
  return (
    <div className="relative shrink-0 -scale-x-100" style={{ width: FIGURE_WIDTH, height: FIGURE_HEIGHT }}>
      {src === null ? null : (
        <img
          src={src}
          alt={view.name}
          className="absolute max-w-none"
          style={{
            width: crop.width,
            height: crop.height,
            left: crop.left - SIDE_SHIFT,
            top: crop.top - FIGURE_DROP * FIGURE_SCALE,
          }}
        />
      )}
    </div>
  )
}

/** EXP 알약. 바는 경험치 비율만큼 채우고 숫자는 소수 셋째 자리까지다 */
function ExpPill({ rate }: { readonly rate: number }) {
  return (
    <span className="flex items-center gap-2.5 rounded-full bg-panel px-3.5 py-2">
      <span className="text-xs text-text-muted">EXP</span>
      <span
        role="progressbar"
        aria-label="경험치"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rate}
        className="h-2 overflow-hidden rounded-full bg-hover"
        style={{ width: EXP_BAR_WIDTH }}
      >
        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, rate))}%` }} />
      </span>
      <span className="text-sm font-bold text-text tabular-nums">{`${rate.toFixed(3)}%`}</span>
    </span>
  )
}

function Countdown({ label, tiles }: { readonly label: string; readonly tiles: readonly CountdownTile[] }) {
  return (
    <div role="timer" aria-label={`${label} ${tiles.map((tile) => `${tile.value}${tile.unit}`).join(' ')}`} className="flex flex-col gap-1.5">
      <span aria-hidden="true" className="text-xs font-bold text-text-muted">
        {label}
      </span>
      <span aria-hidden="true" className="flex gap-[3px]">
        {tiles.map((tile) => (
          <span key={tile.unit} className="flex flex-col items-center gap-[3px]">
            <span className="flex h-[43px] w-[52px] items-center justify-center rounded-xl bg-panel text-2xl font-bold text-text tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.05)]">
              {tile.value}
            </span>
            <span className="text-xs text-text-subtle">{tile.unit}</span>
          </span>
        ))}
      </span>
    </div>
  )
}

/**
 * today 의 인사 줄. 왼쪽에 대표 캐릭터의 전신 그림과 이름 · 길드 · 레벨 · EXP, 오른쪽에 일일 · 주간 초기화까지 남은 시간의 숫자 타일이다.
 * 타일은 1초마다 바뀐다. 조회할 수 없는 캐릭터는 흰 실루엣이 서고 EXP 알약 대신 `조회 불가` 알약이다. 추적 캐릭터가 없으면 그 사실을 한 줄로
 * 알린다.
 *
 * @example <TodayGreeting representative={view.representative} fetchedAt={fetchedAt} dailyResetAtMs={view.resets.daily.atMs} weeklyResetAtMs={view.resets.weekly.atMs} />
 */
export function TodayGreeting({
  representative,
  fetchedAt,
  dailyResetAtMs,
  weeklyResetAtMs,
}: {
  readonly representative: RepresentativeView | null
  readonly fetchedAt: string | null
  readonly dailyResetAtMs: number
  readonly weeklyResetAtMs: number
}) {
  const nowMs = useNowMs(1000)
  const stamp = formatFetchedAt(fetchedAt)
  return (
    <div className="flex h-[210px] items-center gap-[22px] pt-11 pb-[50px] pl-1.5">
      {representative === null ? null : <Figure view={representative} />}
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-xs text-text-subtle">{stamp === '' ? 'today' : `today · ${stamp}`}</p>
        {representative === null ? (
          <p className="text-sm text-text-muted">추적 중인 캐릭터가 없습니다</p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <WorldEmblem worldKey={representative.worldKey} height={24} />
              <p className="truncate text-2xl font-bold text-text">{representative.name}</p>
              {typeof representative.guildName === 'string' ? (
                <span className="shrink-0 text-sm text-text-muted">{representative.guildName}</span>
              ) : null}
            </div>
            <div className="flex items-center gap-[13px]">
              <span className="text-sm whitespace-pre text-text-muted">
                {representative.jobClass === undefined ? `Lv. ${representative.level}` : `Lv. ${representative.level}  ${representative.jobClass}`}
              </span>
              {representative.unavailable ? (
                <span className="rounded-full bg-rise-soft px-3.5 py-2 text-xs font-bold text-rise">조회 불가</span>
              ) : representative.expRate === undefined ? null : (
                <ExpPill rate={representative.expRate} />
              )}
            </div>
          </>
        )}
      </div>
      <div className="flex-1" />
      <div className="flex shrink-0 items-end gap-[38px]">
        <Countdown label="일일 초기화까지" tiles={dailyCountdownTiles(dailyResetAtMs - nowMs)} />
        <Countdown label="주간 초기화까지" tiles={weeklyCountdownTiles(weeklyResetAtMs - nowMs)} />
      </div>
    </div>
  )
}
