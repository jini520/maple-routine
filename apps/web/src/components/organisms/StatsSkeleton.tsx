'use client'

import { arcPath } from '@maple-routine/core/lib/today/semi-donut'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { Skeleton } from '../atoms/Skeleton'
import { StatsSection } from '../molecules/StatsSection'
import { StatsCardGrid } from './StatsCardGrid'
import { useDonutBox } from './StatsCategoryCard'
import { TREND_CHART_HEIGHT } from './StatsTrendCard'

/** `StatsTrendCard` 의 왼쪽 눈금 폭 · 0 선 아래(축 글자 두 줄)의 높이 · 위 여백 */
const TREND = { axisLeft: 46, axisBottom: 32, top: 8 } as const
/** 추이 막대 여덟의 높이. 시안의 불러오는 중 그림과 같고, 그래프 높이 190 기준이라 낮은 그래프에서는 그만큼 줄인다 */
const TREND_BARS = [42, 74, 30, 62, 98, 48, 68, 86] as const
/** `StatsCharacterCard` 의 단상 그림 자리 높이와 2 · 1 · 3 위 블록 높이 */
const PODIUM = { figure: 62, blocks: [63, 77, 53] } as const
/** `StatsCumulativeCard` 의 그래프 높이 · 위아래 여백 */
const CUMULATIVE = { chart: 96, pad: 8 } as const
/** 누적 곡선을 잇는 점 수 */
const CUMULATIVE_POINTS = 32

/** 글자 한 줄의 자리. 막대는 줄 높이보다 낮게 세워야 글자로 읽힌다 */
function LineBar({ height, className }: { readonly height: number; readonly className: string }) {
  return (
    <span className="flex items-center" style={{ height }}>
      <Skeleton className={`rounded-[4px] ${className}`} />
    </span>
  )
}

/** 제목 옆 세그먼트 자리. 없으면 제목 줄이 낮아져 값이 들어올 때 아래가 밀린다 */
function SegmentPill({ className = 'w-[137px]' }: { readonly className?: string }) {
  return <Skeleton className={`h-6 shrink-0 rounded-full ${className}`} />
}

/** 0 선 위로 선 막대 여덟과 눈금 · 축 글자 자리 */
function TrendChart() {
  const chart = TREND_CHART_HEIGHT[useFrame()]
  const zero = chart - TREND.axisBottom
  const shrink = (zero - TREND.top) / (TREND_CHART_HEIGHT.wide - TREND.axisBottom - TREND.top)
  return (
    <div className="relative" style={{ height: chart }}>
      {[TREND.top, (TREND.top + zero) / 2, zero].map((tick) => (
        <Skeleton key={tick} className="absolute left-3 h-2 w-7 rounded-[4px]" style={{ top: tick - 4 }} />
      ))}
      <span className="absolute right-0 h-px bg-line" style={{ left: TREND.axisLeft, top: zero }} />
      <div className="absolute inset-y-0 right-0 flex" style={{ left: TREND.axisLeft }}>
        {TREND_BARS.map((height, index) => (
          <span key={index} className="relative flex-1">
            <Skeleton className="absolute left-1/2 w-[18px] -translate-x-1/2" style={{ top: zero - height * shrink, height: height * shrink }} />
            <Skeleton className="absolute bottom-2.5 left-1/2 h-2 w-5 -translate-x-1/2 rounded-[4px]" />
          </span>
        ))}
      </div>
    </div>
  )
}

/** 반원 도넛과 오른쪽 항목 글자 자리 */
function DonutChart() {
  const [donut, box] = useDonutBox()
  return (
    <div ref={donut} className="relative" style={{ height: box.height }}>
      <svg aria-hidden="true" width={box.cx * 2} height={box.cy} className="absolute top-0 left-0 fill-field motion-safe:animate-skeleton-pulse">
        <path d={arcPath(box.cx, box.cy, box.outer, box.inner, -Math.PI / 2, Math.PI / 2)} />
      </svg>
      <div className="absolute right-0 flex flex-col gap-4" style={{ top: box.cy * 0.2 }}>
        {[0, 1, 2].map((index) => (
          <span key={index} className="flex flex-col items-end gap-1">
            <Skeleton className="h-2.5 w-14 rounded-[4px]" />
            <Skeleton className="h-2 w-10 rounded-[4px]" />
          </span>
        ))}
      </div>
    </div>
  )
}

/** 0 에서 1 사이 위치의 누적 높이 비율. 곧게 오르지 않고 중간에 한 번 주춤한다. 앱 스켈레톤과 같은 곡선이다 */
function cumulativeRatio(progress: number): number {
  return 0.12 + 0.88 * progress ** 1.4 - 0.06 * Math.sin(progress * Math.PI * 2)
}

/** 오른쪽으로 갈수록 오르는 누적 면적. 폭은 비율이라 viewBox 를 늘려 그린다 */
function CumulativeChart() {
  const plotHeight = CUMULATIVE.chart - CUMULATIVE.pad * 2
  const curve = Array.from({ length: CUMULATIVE_POINTS }, (_, index) => {
    const progress = index / (CUMULATIVE_POINTS - 1)
    return `L${(progress * 100).toFixed(2)} ${(CUMULATIVE.pad + plotHeight * (1 - cumulativeRatio(progress))).toFixed(1)}`
  }).join(' ')
  const bottom = CUMULATIVE.chart - CUMULATIVE.pad
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 100 ${CUMULATIVE.chart}`}
      preserveAspectRatio="none"
      width="100%"
      height={CUMULATIVE.chart}
      className="mt-3 block fill-field motion-safe:animate-skeleton-pulse"
    >
      <path d={`M0 ${bottom} ${curve} L100 ${bottom} Z`} />
    </svg>
  )
}

/** 읽는 동안의 카드 판. 제목은 그대로 세운다 */
function BusyCard({ title, aside, trailing, children }: { readonly title: string; readonly aside?: ReactNode; readonly trailing?: ReactNode; readonly children: ReactNode }) {
  return (
    <StatsSection title={title} aside={aside} trailing={trailing} busy>
      {children}
    </StatsSection>
  )
}

/**
 * 통계의 조회 중 자리. 읽기 전에 `0 메소` 와 빈 그래프로 기록이 없다고 말하지 않으려고 둔다. 카드 제목과 세그먼트 자리는 그대로 세우고
 * 본문을 `field` 막대로 채운다. 막대 높이는 각 카드의 상수(그래프 높이 · 단상 블록 · 도넛 높이 · 사냥 줄 · 보스 타일)와 글자 줄 높이에서
 * 온다. 카드 모양을 고치면 여기 높이도 함께 고칠 것. 카드를 놓는 자리는 값이 든 카드와 같은 `StatsCardGrid` 가 정한다.
 *
 * @example {cards === null ? <StatsSkeleton /> : …}
 */
export function StatsSkeleton() {
  const phone = useFrame() === 'phone'
  const bossTotal = <Skeleton className="h-5 w-[117px] rounded-[4px]" />
  return (
    <div role="status" aria-busy="true" aria-label="통계를 불러오고 있어요">
      <StatsCardGrid
        cards={{
          net: (
            <BusyCard title="순수익">
              <div className="flex items-end justify-between gap-3">
                <LineBar height={31} className="h-6 w-32" />
                <span className="flex flex-col items-end gap-1">
                  <LineBar height={17} className="h-2.5 w-20" />
                  <LineBar height={17} className="h-2.5 w-20" />
                </span>
              </div>
            </BusyCard>
          ),
          trend: (
            <BusyCard title="추이" aside={<LineBar height={16} className="h-2.5 w-[118px]" />} trailing={<SegmentPill />}>
              <TrendChart />
            </BusyCard>
          ),
          characters: (
            <BusyCard title="캐릭터별" trailing={<SegmentPill />}>
              <div className="flex items-end gap-8 phone:gap-2">
                <div className="flex flex-1 flex-col gap-2">
                  <LineBar height={20} className="h-3 w-24" />
                  {[0, 1, 2, 3, 4].map((index) => (
                    <span key={index} className="flex flex-col gap-1">
                      <LineBar height={15} className="h-2.5 w-16" />
                      <Skeleton className="h-[7px] w-full rounded-full" />
                    </span>
                  ))}
                </div>
                <div className="flex w-[133px] shrink-0 items-end gap-0.5" style={{ paddingTop: PODIUM.figure }}>
                  {PODIUM.blocks.map((height, index) => (
                    <Skeleton key={index} className="flex-1 rounded-t-lg rounded-b-[3px]" style={{ height }} />
                  ))}
                </div>
              </div>
            </BusyCard>
          ),
          income: (
            <BusyCard title="수입 내역">
              <DonutChart />
            </BusyCard>
          ),
          bosses: (
            <BusyCard
              title="보스별 수입"
              trailing={
                <span className="flex items-center gap-4">
                  {phone ? null : bossTotal}
                  <SegmentPill className="w-[116px]" />
                </span>
              }
            >
              {phone ? <span className="flex h-[25px] items-center">{bossTotal}</span> : null}
              <div className="flex gap-2 overflow-hidden">
                {Array.from({ length: 8 }, (_, index) => (
                  // 크기는 `StatsBossCard` 의 타일과 같다.
                  <Skeleton key={index} className="h-[142px] w-[88px] shrink-0 rounded-[12px]" />
                ))}
              </div>
            </BusyCard>
          ),
          expense: (
            <BusyCard title="지출 내역">
              <DonutChart />
            </BusyCard>
          ),
          hunt: (
            <BusyCard title="사냥 수입">
              <div className="flex flex-col gap-0.5">
                <LineBar height={25} className="h-5 w-28" />
                <LineBar height={16} className="h-2.5 w-[68px]" />
              </div>
              <div className="flex flex-col gap-2">
                <Skeleton className="h-11 rounded-[12px]" />
                <Skeleton className="h-11 rounded-[12px]" />
              </div>
            </BusyCard>
          ),
          cumulative: (
            <BusyCard title="누적 순수익">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <LineBar height={31} className="h-6 w-28" />
                <Skeleton className="h-[25px] w-[145px] rounded-full" />
              </div>
              <CumulativeChart />
            </BusyCard>
          ),
        }}
      />
    </div>
  )
}
