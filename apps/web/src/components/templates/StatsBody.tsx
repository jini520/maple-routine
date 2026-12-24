'use client'

import type { BossCycle } from '@maple-routine/core/types'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { ReactNode } from 'react'

import { PeriodStepper, type StepperAction } from '../molecules/PeriodStepper'
import { Segment } from '../molecules/Segment'
import { PageTitleRow } from '../organisms/PageTitleRow'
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

/** 네 줄에 놓는 카드 여덟 */
export interface StatsCards {
  readonly net: ReactNode
  readonly trend: ReactNode
  readonly characters: ReactNode
  readonly income: ReactNode
  readonly bosses: ReactNode
  readonly expense: ReactNode
  readonly hunt: ReactNode
  readonly cumulative: ReactNode
}

/**
 * 통계 본문. 앱 `StatsScreen` 이 한 줄씩 쌓는 카드를 넓은 폭에 맞게 네 줄로 놓는다. 1줄 순수익, 2줄 추이 | 캐릭터별, 3줄 수입 내역 |
 * 보스별 수입(두 칸), 4줄 지출 내역 | 사냥 수입 | 누적 순수익이다. 한 줄의 카드는 같은 높이로 늘어난다.
 *
 * 제목 줄은 가계부와 같은 모양이다. 제목 · 기간 스테퍼 · (빈자리) · 주간/월간 탭이다.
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
  return (
    <div className="flex flex-col gap-4">
      <PageTitleRow title="통계" faq={faq} caption={caption} lead={<PeriodStepper size="sm" {...head.period} />}>
        <Segment label="통계 기간" size="md" options={CYCLES} selected={head.cycle} onSelect={head.onSelectCycle} labelOf={(cycle) => CYCLE_LABELS[cycle]} />
      </PageTitleRow>
      {failed !== undefined ? (
        failed
      ) : cards === null ? (
        <StatsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {cards.net}
          <div className="grid grid-cols-2 gap-4">
            {cards.trend}
            {cards.characters}
          </div>
          <div className="grid grid-cols-3 gap-4">
            {cards.income}
            <div className="col-span-2">{cards.bosses}</div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {cards.expense}
            {cards.hunt}
            {cards.cumulative}
          </div>
        </div>
      )}
    </div>
  )
}
