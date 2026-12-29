'use client'

import type { CharacterTotals } from '@maple-routine/core/features/stats/aggregate'
import { characterBarsOf, STATS_VALUE_MODES, statsValueOf, type StatsValueMode } from '@maple-routine/core/features/stats/character-bars'
import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoCompact, formatMesoNet } from '@maple-routine/core/lib/cashbook/meso-compact'
import { FIGURE_BOX, figureCropStyle } from '@maple-routine/core/lib/figure-crop'
import { podiumAmountScale, podiumBlockPadding, podiumNameLines } from '@maple-routine/core/lib/stats/podium-name'
import { useLayoutEffect, useRef, useState } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { Segment } from '../molecules/Segment'
import { StatsSection } from '../molecules/StatsSection'

/** 전신 칸(`FIGURE_BOX`)을 이 폭으로 줄여 세운다. 앱 단상과 같은 크기다 */
const FIGURE_WIDTH = 72
const FIGURE_SCALE = FIGURE_WIDTH / FIGURE_BOX.width
/** 블록 위 그림 자리 높이. 발끝이 자리 바닥에 닿고, 모자 · 무기는 자리 밖으로도 그려진다 */
const FIGURE_HEIGHT = FIGURE_BOX.height * FIGURE_SCALE
/** 그림끼리 겹칠 때의 차례. 순위 차례이고 1위가 맨 앞, 다음이 3위다 */
const FIGURE_Z = [3, 1, 2]
/** `text-10` 의 줄 높이. 줄이 적은 블록을 이만큼씩 늘려 순위가 안 뒤집히게 */
const NAME_LINE_HEIGHT = 15
/** 단상 금액의 좌우 여백 */
const AMOUNT_PAD = 2
/** 화면에 서는 차례. 2위 · 1위 · 3위 */
const PODIUM_ORDER = [1, 0, 2]

/** 그 보기의 값 색. 수입은 수입 색, 지출은 지출 색, 순수익은 부호를 따르고 0 은 본문 색이다 */
function valueTone(mode: StatsValueMode, value: number): string {
  if (value === 0) return 'text-text'
  if (mode === '지출') return 'text-fall'
  return mode === '순수익' && value < 0 ? 'text-fall' : 'text-rise'
}

/**
 * 단상 위 캐릭터. 넥슨 그림 그대로 왼쪽을 본다. 그림 주소를 모르면 흰 실루엣이 같은 자리에 선다.
 *
 * Figma 데모 전신 그림은 넥슨 그림을 뒤집어 둔 것이라 시안에서는 뒤집혀 있어도 여기서는 뒤집지 않는다.
 */
function Figure({ url, rank }: { readonly url: string | undefined; readonly rank: number }) {
  const silhouette = unknownCharacterAsset()
  const known = url !== undefined
  const src = known ? url : silhouette === null ? null : imageSrc(silhouette)
  const crop = figureCropStyle(FIGURE_SCALE, known)
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2"
      style={{ width: FIGURE_WIDTH, height: FIGURE_HEIGHT, zIndex: FIGURE_Z[rank] }}
    >
      {src === null ? null : (
        <img src={src} alt="" className="absolute max-w-none" style={{ width: crop.width, height: crop.height, left: crop.left, top: crop.top }} />
      )}
    </span>
  )
}

/**
 * 통계의 캐릭터별 카드. 앱 캐릭터별 카드와 같은 막대 · 단상을 놓는다. 왼쪽은 캐릭터마다 0 축 가로 막대, 오른쪽은 그 보기의
 * 상위 셋이 서는 단상이다. 메이플 ID 줄은 그림이 없어 막대에만 선다.
 *
 * @example <StatsCharacterCard rows={characters} images={images} />
 */
export function StatsCharacterCard({
  rows,
  images,
}: {
  readonly rows: readonly CharacterTotals[]
  /** 줄의 키 → 전신 그림 주소. 없는 줄은 흰 실루엣이 선다 */
  readonly images: ReadonlyMap<string, string>
}) {
  const [mode, setMode] = useState<StatsValueMode>('순수익')
  const net = mode === '순수익'
  const { bars, total, zero, podium } = characterBarsOf(rows, mode)
  const nameLineCounts = podium.map((row) => podiumNameLines(row.name).length)
  const amountOf = (row: CharacterTotals) => (net ? formatMesoNet(statsValueOf(row, mode)) : formatMesoCompact(statsValueOf(row, mode)))

  // 단상 금액 셋을 같은 크기로 줄인다. 줄이지 않은 폭을 숨은 글자로 재고 블록 폭과 견준다.
  const measures = useRef<(HTMLSpanElement | null)[]>([])
  const block = useRef<HTMLDivElement>(null)
  const [amountScale, setAmountScale] = useState(1)
  const amounts = podium.map(amountOf).join('|')
  useLayoutEffect(() => {
    const widths = measures.current.flatMap((element) => (element === null ? [] : [element.getBoundingClientRect().width]))
    const room = (block.current?.clientWidth ?? 0) - AMOUNT_PAD * 2
    setAmountScale(podiumAmountScale(widths, room))
  }, [amounts])

  return (
    <StatsSection title="캐릭터별" trailing={<Segment label="캐릭터별 보기" size="xs" options={STATS_VALUE_MODES} selected={mode} onSelect={setMode} />}>
      <div className="flex items-end gap-8 phone:gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-2 self-start">
          <p className="flex items-baseline gap-1.5">
            <span className="text-11 text-text-muted">{mode}</span>
            <span className={`text-sm font-bold tabular-nums ${valueTone(mode, total)}`}>{net ? formatMesoNet(total) : formatMesoCompact(total)}</span>
          </p>
          {bars.map(({ row, value, positive, left, width, percent }) => {
            const fill = mode === '지출' || !positive ? 'bg-fall' : 'bg-rise'
            return (
              <div key={row.key} data-character-row={row.key} className="flex flex-col gap-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-10 text-text">{row.name}</span>
                  <span className="flex shrink-0 items-baseline gap-[3px] text-10 tabular-nums">
                    {percent === null ? null : <span className="text-text-muted">{`${percent}%`}</span>}
                    <span className={`font-bold ${valueTone(mode, value)}`}>{net ? formatMesoNet(value) : formatMesoCompact(value)}</span>
                  </span>
                </p>
                <div className="relative h-[7px] rounded-full bg-field">
                  {net ? (
                    <span aria-hidden="true" data-zero-axis="true" className="absolute -top-[3px] -bottom-[3px] w-px bg-text-subtle" style={{ left: `${zero}%` }} />
                  ) : null}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 ${fill} ${net ? (positive ? 'rounded-r-full' : 'rounded-l-full') : 'rounded-full'}`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div className="relative flex w-[133px] shrink-0 items-end gap-0.5">
          {/* 줄이지 않은 금액의 폭을 재는 보이지 않는 글자. 판이 글자 폭만큼 넓어야 잘리지 않은 폭이 나오고, 단상 오른쪽 끝에 붙어야 본문 밖으로 나가 가로 스크롤을 만들지 않는다 */}
          <div aria-hidden="true" className="invisible absolute top-0 right-0 flex w-max flex-col items-start">
            {podium.map((row, rank) => (
              <span
                key={row.key}
                ref={(element) => {
                  measures.current[rank] = element
                }}
                className="text-10 font-bold whitespace-nowrap tabular-nums"
              >
                {amountOf(row)}
              </span>
            ))}
          </div>
          {PODIUM_ORDER.map((rank) => {
            const row = podium[rank]
            if (row === undefined) return <div key={`empty-${rank}`} className="flex-1" />
            const value = statsValueOf(row, mode)
            const first = rank === 0
            return (
              <div key={row.key} role="group" aria-label={`${rank + 1}위 ${row.name}`} className="relative flex flex-1 flex-col items-center" style={{ paddingTop: FIGURE_HEIGHT }}>
                <Figure url={images.get(row.key)} rank={rank} />
                <div
                  ref={first ? block : undefined}
                  className={`flex w-full flex-col items-center gap-px rounded-t-lg rounded-b-[3px] pt-1 ${first ? 'bg-accent-soft' : 'bg-field'}`}
                  style={{ paddingBottom: podiumBlockPadding(nameLineCounts, rank, NAME_LINE_HEIGHT) }}
                >
                  <span className={`text-xs font-bold ${first ? 'text-accent-ink' : 'text-text-muted'}`}>{rank + 1}</span>
                  {/* 줄은 `podiumNameLines` 가 나눈다. 폭을 블록보다 넓게 열어 네 자 이름이 조금 넘쳐도 다시 꺾지 않게 한다 */}
                  <span className="w-[140%] text-center text-10 whitespace-pre text-text">{podiumNameLines(row.name).join('\n')}</span>
                  <span
                    className={`w-full text-center font-bold whitespace-nowrap tabular-nums ${valueTone(mode, value)}`}
                    style={{ paddingInline: AMOUNT_PAD, fontSize: 10 * amountScale, lineHeight: `${NAME_LINE_HEIGHT}px` }}
                  >
                    {amountOf(row)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </StatsSection>
  )
}
