'use client'

import type { TradeFilter, TradeRow, TradeSection } from '@maple-routine/core/features/trade-history/rows'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { Calendar } from 'lucide-react'
import type { ReactNode } from 'react'

import { Spinner } from '../atoms/Spinner'
import { EmptyState } from '../molecules/EmptyState'
import { Segment } from '../molecules/Segment'
import { PageTitleRow } from '../organisms/PageTitleRow'
import { TradeRows } from '../organisms/TradeRows'

type Side = TradeFilter['side']

const SIDES: readonly Side[] = ['all', 'sale', 'purchase']
const SIDE_LABELS: Record<Side, string> = { all: '전체', sale: '판매', purchase: '구매' }

/** 목록을 읽는 동안의 자리. 목록 줄과 같은 모서리 14 판이다 */
function Loading() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[14px] bg-panel p-6">
      <Spinner />
      <p className="text-xs text-text-muted">불러오고 있어요</p>
    </div>
  )
}

/**
 * 거래 내역 본문. 앱의 `TradeHistoryScreen` 과 같은 흐름(필터 · 날짜 제목 아래 줄)을 넓은 폭에 맞게 왼쪽 필터 카드, 오른쪽 목록 두 열로
 * 놓는다. 판매 · 구매 세그먼트는 앱처럼 제목 줄 오른쪽 끝이다. 2차 메뉴의 페이지라 앱 머리의 뒤로 가기는 두지 않는다.
 *
 * 필터 카드는 목록을 굴려도 화면 위에 붙어 있다. 석 달 치 목록은 길어서, 맨 위로 올라가야만 필터를 바꿀 수 있으면 두 열이 쓸모가 없다.
 *
 * @example <TradeHistoryBody faq={faq} caption={caption} side={filter.side} onSelectSide={pickSide} filters={<TradeFilterCard … />} sections={sections} onOpenRow={setOpened} />
 */
export function TradeHistoryBody({
  faq,
  caption,
  side,
  onSelectSide,
  filters,
  sections,
  failed,
  onOpenRow,
}: {
  readonly faq: FaqSheetContent | null
  /** 실시간 값을 받은 시각(`12:34:56 기준`). 모르면 빈 글자 */
  readonly caption: string
  readonly side: Side
  readonly onSelectSide: (side: Side) => void
  readonly filters: ReactNode
  /** 날짜마다 묶은 줄. 아직 못 읽었으면 `null` 이다. 읽기 전에 빈 문구를 보이면 기록이 없는 것으로 읽힌다 */
  readonly sections: readonly TradeSection[] | null
  /** 기록을 받지 못했을 때 목록 대신 서는 안내(`FailedNotice`) */
  readonly failed?: ReactNode
  readonly onOpenRow: (row: TradeRow) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <PageTitleRow title="거래 내역" faq={faq} caption={caption}>
        <Segment label="판매 · 구매" size="md" options={SIDES} selected={side} onSelect={onSelectSide} labelOf={(option) => SIDE_LABELS[option]} />
      </PageTitleRow>
      <div className="flex items-start gap-4">
        <div className="sticky top-6 w-[360px] shrink-0">{filters}</div>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {/* 기록이 아예 없을 때와 필터에 맞는 기록이 없을 때 같은 문구다. 가계부의 빈 목록과 같은 글자다 */}
          {failed !== undefined ? (
            failed
          ) : sections === null ? (
            <Loading />
          ) : sections.length === 0 ? (
            <EmptyState icon={Calendar} title="아직 기록이 없어요" radius={14} />
          ) : (
            <TradeRows sections={sections} onOpenRow={onOpenRow} />
          )}
        </div>
      </div>
    </div>
  )
}
