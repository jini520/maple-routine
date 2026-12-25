'use client'

import type { BossCycle } from '@maple-routine/core/types'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { PeriodStepper, type StepperAction } from '../molecules/PeriodStepper'
import { Segment } from '../molecules/Segment'
import { PageTitleRow } from '../organisms/PageTitleRow'
import { StatsCardGrid, type StatsCards } from '../organisms/StatsCardGrid'
import { StatsSkeleton } from '../organisms/StatsSkeleton'

const CYCLES: readonly BossCycle[] = ['weekly', 'monthly']
const CYCLE_LABELS: Record<BossCycle, string> = { weekly: '주간', monthly: '월간' }

/** 제목 줄의 값. 기간 스테퍼와 주간/월간 탭이다 */
export interface StatsHeadView {
  readonly cycle: BossCycle
  readonly onSelectCycle: (cycle: BossCycle) => void
  readonly period: {
    readonly primary: string
    readonly secondary: string
    readonly year: string | null
    readonly prev: StepperAction
    readonly next: StepperAction
    readonly jumpForward: StepperAction
  }
}

/**
 * 통계 본문. 제목 줄 아래에 앱 `StatsScreen` 과 같은 카드 여덟을 구간마다의 배치(`StatsCardGrid`)로 놓는다.
 *
 * 넓은 폭의 제목 줄은 가계부와 같은 모양이다. 제목 · 기간 스테퍼 · (빈자리) · 주간/월간 탭이다. 중간 · 좁은 폭은 기간 스테퍼를 아래 줄로
 * 내린다. 중간 폭은 왼쪽, 좁은 폭은 가운데에 선다.
 *
 * @example <StatsBody faq={faq} caption={caption} head={head} cards={loading ? null : cards} />
 */
export function StatsBody({
  faq,
  caption,
  head,
  cards,
  failed,
}: {
  readonly faq: FaqSheetContent | null
  /** 실시간 값을 받은 시각(`12:34:56 기준`). 모르면 빈 글자 */
  readonly caption: string
  readonly head: StatsHeadView
  /** 아직 다 읽지 못했으면 `null` 이고 카드 자리에 막대가 선다 */
  readonly cards: StatsCards | null
  /** 기록을 받지 못했을 때 카드 대신 서는 안내(`FailedNotice`) */
  readonly failed?: ReactNode
}) {
  const wide = useFrame() === 'wide'
  const segment = <Segment label="통계 기간" size="md" options={CYCLES} selected={head.cycle} onSelect={head.onSelectCycle} labelOf={(cycle) => CYCLE_LABELS[cycle]} />
  const stepper = <PeriodStepper size="sm" {...head.period} />

  return (
    <div className="flex flex-col gap-4 phone:gap-3 phone:px-4">
      <PageTitleRow title="통계" faq={faq} caption={caption} lead={wide ? stepper : undefined}>
        {segment}
      </PageTitleRow>
      {wide ? null : <div className="flex phone:justify-center">{stepper}</div>}
      {failed !== undefined ? (
        failed
      ) : cards === null ? (
        <StatsSkeleton />
      ) : (
        <StatsCardGrid cards={cards} />
      )}
    </div>
  )
}
