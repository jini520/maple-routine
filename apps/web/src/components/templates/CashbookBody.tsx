'use client'

import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { PeriodStepper, type StepperAction } from '../molecules/PeriodStepper'
import { Segment } from '../molecules/Segment'
import { PageTitleRow } from '../organisms/PageTitleRow'

type CashbookView = 'weekly' | 'monthly'
const VIEWS: readonly CashbookView[] = ['weekly', 'monthly']
const VIEW_LABELS: Record<CashbookView, string> = { weekly: '주간', monthly: '월간' }

/** 제목 줄의 값. 기간 스테퍼와 주간/월간 탭이다 */
export interface CashbookHeadView {
  readonly view: CashbookView
  readonly onSelectView: (view: CashbookView) => void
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
 * 가계부 본문. 앱의 `CashbookScreen` 과 같은 흐름(기간 · 기간 합계 · 달력 · 고른 날)을 위에서 아래로 놓는다.
 *
 * 넓은 폭의 제목 줄은 제목 · 기간 스테퍼 · (빈자리) · 할 일 · 주간/월간 탭이다. 중간 폭은 기간 스테퍼가 아래 줄 왼쪽으로, 좁은 폭은 할 일 ·
 * 탭이 아래 줄 오른쪽으로, 기간 스테퍼가 그 아래 가운데로 내려간다. `거래 내역` 은 2차 메뉴의 따로 된 페이지라 제목 줄에 버튼을 두지 않는다.
 *
 * @example <CashbookBody faq={faq} caption={caption} head={head} summary={<PeriodSummary … />} calendar={<CalendarGrid … />} day={…} />
 */
export function CashbookBody({
  faq,
  caption,
  head,
  actions,
  summary,
  calendar,
  day,
  failed,
}: {
  readonly faq: FaqSheetContent | null
  /** 실시간 값을 받은 시각(`12:34:56 기준`). 모르면 빈 글자 */
  readonly caption: string
  readonly head: CashbookHeadView
  /** 탭 앞에 서는 할 일(`＋ 기록 추가`). 없으면 탭만 선다 */
  readonly actions?: ReactNode
  readonly summary: ReactNode
  readonly calendar: ReactNode
  /** 고른 날의 기록. 그날을 아직 읽지 못했으면 `null` 이고 자리를 비운다. 빈 상태가 한 번 번쩍이면 기록이 없는 것으로 읽힌다 */
  readonly day: ReactNode | null
  /** 기록을 받지 못했을 때 기간 합계 · 달력 · 고른 날 대신 서는 안내(`FailedNotice`) */
  readonly failed?: ReactNode
}) {
  const frame = useFrame()
  const segment = <Segment label="가계부 보기" size="md" options={VIEWS} selected={head.view} onSelect={head.onSelectView} labelOf={(view) => VIEW_LABELS[view]} />
  const stepper = <PeriodStepper size="sm" {...head.period} />

  function titleRows(): ReactNode {
    if (frame === 'wide') {
      return (
        <PageTitleRow title="가계부" faq={faq} caption={caption} lead={stepper}>
          {actions}
          {actions === undefined ? null : <span aria-hidden="true" className="w-2 shrink-0" />}
          {segment}
        </PageTitleRow>
      )
    }
    if (frame === 'mid') {
      return (
        <>
          <PageTitleRow title="가계부" faq={faq} caption={caption}>
            {actions}
            {segment}
          </PageTitleRow>
          <div className="flex">{stepper}</div>
        </>
      )
    }
    return (
      <>
        <div className="flex flex-col gap-3">
          <PageTitleRow title="가계부" faq={faq} caption={caption} />
          <div className="flex items-center justify-end gap-2.5">
            {actions}
            {segment}
          </div>
        </div>
        <div className="flex justify-center">{stepper}</div>
      </>
    )
  }

  return (
    <div className="flex flex-col gap-4 phone:px-4">
      {titleRows()}
      {failed ?? (
        <>
          {summary}
          {calendar}
          {day}
        </>
      )}
    </div>
  )
}
