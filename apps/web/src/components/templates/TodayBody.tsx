'use client'

import type { NextPartyView, TodayViewModel } from '@maple-routine/core/features/today/view-model'
import { useState } from 'react'

import { clampPage, pageCountOf, pageItems } from '../../lib/paging'
import { CrystalSalesWidget } from '../organisms/CrystalSalesWidget'
import { NextPartyWidget } from '../organisms/NextPartyWidget'
import { RemainingScheduleWidget } from '../organisms/RemainingScheduleWidget'
import { SharedContentWidget } from '../organisms/SharedContentWidget'
import { TodayGreeting } from '../organisms/TodayGreeting'
import { TopPriceWidget } from '../organisms/TopPriceWidget'
import { UnpricedWidget } from '../organisms/UnpricedWidget'
import { WeeklyIncomeWidget } from '../organisms/WeeklyIncomeWidget'

/** 2/3 과 1/3 로 나눈 줄. 칸 폭을 비율로 못 박는다. 플렉스로 나누면 글자가 긴 쪽이 폭을 더 가져가 줄마다 경계가 갈린다 */
const TWO_THIRDS_ROW = 'grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-stretch gap-4'

/** 공유 컨텐츠 · 결정석 판매의 한 쪽에 놓는 메이플 ID 수 */
const MAPLE_IDS_PER_PAGE = 3

/**
 * today 본문. 줄을 고정해 놓는다. 인사 줄, 공유 컨텐츠(2/3)와 결정석 판매(1/3), 남은 스케줄, 다음 파티 스케줄, 이번 주 수입(2/3)과 이번 주
 * 최고가 · 가격 미입력(1/3)이다. 그릴 파티 회차가 없으면 다음 파티 스케줄이 맨 아래 줄로 간다. 줄 사이와 위젯 사이는 16 이다.
 *
 * 공유 컨텐츠와 결정석 판매는 같은 쪽을 함께 넘긴다. 같은 줄에 같은 메이플 ID 가 서게 하려는 것이다.
 *
 * @example <TodayBody view={view} fetchedAt={fetchedAt} party={shownOccurrences(view.nextParty, nowMs)} partyNowMs={nowMs} onOpenMotion={openMotion} />
 */
export function TodayBody({
  view,
  fetchedAt,
  party,
  partyNowMs,
  onOpenMotion,
}: {
  readonly view: TodayViewModel
  readonly fetchedAt: string | null
  /** 그릴 파티 회차 */
  readonly party: readonly NextPartyView[]
  readonly partyNowMs: number
  /** 인사 줄의 전신 그림 칸을 눌렀을 때 */
  readonly onOpenMotion: () => void
}) {
  const [page, setPage] = useState(0)
  const total = Math.max(view.sharedContentsByMapleId.length, view.crystalLimits.length)
  const pageCount = pageCountOf(total, MAPLE_IDS_PER_PAGE)
  const shownPage = clampPage(page, total, MAPLE_IDS_PER_PAGE)
  const partyWidget = <NextPartyWidget occurrences={party} nowMs={partyNowMs} />

  return (
    <div className="flex flex-col gap-4">
      <TodayGreeting
        representative={view.representative}
        fetchedAt={fetchedAt}
        dailyResetAtMs={view.resets.daily.atMs}
        weeklyResetAtMs={view.resets.weekly.atMs}
        onOpenMotion={onOpenMotion}
      />
      <div className={TWO_THIRDS_ROW}>
        <SharedContentWidget
          mapleIds={pageItems(view.sharedContentsByMapleId, shownPage, MAPLE_IDS_PER_PAGE)}
          page={shownPage}
          pageCount={pageCount}
          onPage={setPage}
        />
        <CrystalSalesWidget
          mapleIds={pageItems(view.crystalLimits, shownPage, MAPLE_IDS_PER_PAGE)}
          page={shownPage}
          pageCount={pageCount}
          onPage={setPage}
        />
      </div>
      <RemainingScheduleWidget rows={view.schedule} />
      {party.length > 0 ? partyWidget : null}
      <div className={TWO_THIRDS_ROW}>
        <WeeklyIncomeWidget view={view.weeklyIncome} />
        <div className="flex min-w-0 flex-col gap-4">
          <TopPriceWidget className="flex-1" item={view.topItem} />
          <UnpricedWidget className="flex-1" count={view.unpricedCount} />
        </div>
      </div>
      {party.length === 0 ? partyWidget : null}
    </div>
  )
}
