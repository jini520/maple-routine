'use client'

import type { NextPartyView, TodayViewModel } from '@maple-routine/core/features/today/view-model'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { useState } from 'react'

import { useFrame } from '../../frame/use-frame'
import { clampPage, pageCountOf, pageItems } from '../../lib/paging'
import { CrystalSalesWidget } from '../organisms/CrystalSalesWidget'
import { MaspiWidget } from '../organisms/MaspiWidget'
import { NextPartyWidget } from '../organisms/NextPartyWidget'
import { PageTitleRow } from '../organisms/PageTitleRow'
import { RemainingScheduleWidget } from '../organisms/RemainingScheduleWidget'
import { RepresentativeWidget } from '../organisms/RepresentativeWidget'
import { ResetCountdownWidget } from '../organisms/ResetCountdownWidget'
import { PickedSharedContentWidget, SharedContentWidget } from '../organisms/SharedContentWidget'
import { TodayGreeting } from '../organisms/TodayGreeting'
import { TopPriceWidget } from '../organisms/TopPriceWidget'
import { UnpricedWidget } from '../organisms/UnpricedWidget'
import { WeeklyIncomeWidget } from '../organisms/WeeklyIncomeWidget'

/** 2/3 과 1/3 로 나눈 줄. 칸 폭을 비율로 못 박는다. 플렉스로 나누면 글자가 긴 쪽이 폭을 더 가져가 줄마다 경계가 갈린다 */
const TWO_THIRDS_ROW = 'grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-stretch gap-4'

/** 공유 컨텐츠 · 결정석 판매의 한 쪽에 놓는 메이플 ID 수 */
const MAPLE_IDS_PER_PAGE = 3

interface TodayBodyProps {
  readonly view: TodayViewModel
  readonly fetchedAt: string | null
  /** 그릴 파티 회차 */
  readonly party: readonly NextPartyView[]
  readonly partyNowMs: number
  /** 인사 줄 · 대표 캐릭터 카드의 전신 그림 칸을 눌렀을 때 */
  readonly onOpenMotion: () => void
  /** 좁은 폭 공유 컨텐츠의 메이플 ID 를 골랐을 때 */
  readonly onSelectSharedMapleId: (mapleId: string) => void
}

/** 다음 파티 스케줄이 맨 아래 줄로 가는가. 그릴 회차도 이번 주 시간을 정할 파티도 없을 때다. 정할 일이 있으면 그 일이 보이도록 제자리다 */
function staysLast(party: readonly NextPartyView[], view: TodayViewModel): boolean {
  return party.length === 0 && view.undecidedParties.length === 0
}

/** 좁은 폭의 결정석 판매는 메이플 ID 를 모두 놓아 넘길 쪽이 없다 */
const NO_PAGING = () => {}

/**
 * 좁은 폭 본문. 앱 폰 배치의 차례다. 제목 줄, 대표 캐릭터, MASPI, 초기화까지, 결정석 판매, 다음 파티 스케줄, 공유 컨텐츠, 남은 스케줄,
 * 이번 주 수입, 이번 주 최고가 · 가격 미입력(반씩)이다. 앱의 빠른 이동과 공지 배너는 웹에 없다. 블록 사이는 앱 격자 간격인 12 이고, 양옆 16
 * 을 둔다. 좁은 폭의 틀이 양옆 여백을 두지 않는다.
 */
function PhoneTodayBody({ view, fetchedAt, party, partyNowMs, onOpenMotion, onSelectSharedMapleId }: TodayBodyProps) {
  const partyWidget = <NextPartyWidget occurrences={party} undecided={view.undecidedParties} nowMs={partyNowMs} />
  const partyLast = staysLast(party, view)
  return (
    <div className="flex flex-col gap-3 px-4">
      <PageTitleRow title="today" faq={null} caption={formatFetchedAt(fetchedAt)} />
      <RepresentativeWidget representative={view.representative} awaitsInfo={view.awaitsRepresentativeInfo} onOpenMotion={onOpenMotion} />
      <MaspiWidget maspi={view.maspi} />
      <ResetCountdownWidget dailyResetAtMs={view.resets.daily.atMs} weeklyResetAtMs={view.resets.weekly.atMs} />
      <CrystalSalesWidget mapleIds={view.crystalLimits} named={view.crystalLimits.length >= 2} page={0} pageCount={1} onPage={NO_PAGING} />
      {partyLast ? null : partyWidget}
      <PickedSharedContentWidget
        groups={view.sharedContents}
        mapleIds={view.sharedMapleIds}
        selected={view.selectedSharedMapleId}
        onSelect={onSelectSharedMapleId}
      />
      <RemainingScheduleWidget rows={view.schedule} />
      <WeeklyIncomeWidget view={view.weeklyIncome} />
      <div className="grid grid-cols-2 gap-3">
        <TopPriceWidget item={view.topItem} />
        <UnpricedWidget count={view.unpricedCount} />
      </div>
      {partyLast ? partyWidget : null}
    </div>
  )
}

/**
 * today 본문. 줄을 고정해 놓고 폭 구간마다 놓는 법이 다르다.
 *
 * 넓은 폭은 인사 줄, 공유 컨텐츠(2/3)와 결정석 판매(1/3), 남은 스케줄, 다음 파티 스케줄, 이번 주 수입(2/3)과 이번 주 최고가 · 가격
 * 미입력(1/3)이다. 중간 폭은 같은 차례에서 인사 줄의 초기화 타일을 초기화까지 카드 한 줄로 떼고, 나란히 서던 판을 한 줄에 하나씩 쌓고,
 * 최고가 · 가격 미입력을 수입 아래에 반씩 둔다. 좁은 폭은 앱 폰 배치다(`PhoneTodayBody`). 그릴 파티 회차도 이번 주 시간을 정할 파티도
 * 없으면 다음 파티 스케줄이 맨 아래 줄로 간다. 넓음 · 중간 폭의 줄 사이와 위젯 사이는 16 이다.
 *
 * 넓음 · 중간 폭의 공유 컨텐츠와 결정석 판매는 같은 쪽을 함께 넘긴다. 같은 메이플 ID 가 함께 보이게 하려는 것이다.
 *
 * @example <TodayBody view={view} fetchedAt={fetchedAt} party={shownOccurrences(view.nextParty, nowMs)} partyNowMs={nowMs} onOpenMotion={openMotion} onSelectSharedMapleId={select} />
 */
export function TodayBody(props: TodayBodyProps) {
  const { view, fetchedAt, party, partyNowMs, onOpenMotion } = props
  const frame = useFrame()
  const [page, setPage] = useState(0)
  const total = Math.max(view.sharedContentsByMapleId.length, view.crystalLimits.length)
  const pageCount = pageCountOf(total, MAPLE_IDS_PER_PAGE)
  const shownPage = clampPage(page, total, MAPLE_IDS_PER_PAGE)
  if (frame === 'phone') return <PhoneTodayBody {...props} />
  const mid = frame === 'mid'
  const partyWidget = <NextPartyWidget occurrences={party} undecided={view.undecidedParties} nowMs={partyNowMs} />
  const partyLast = staysLast(party, view)

  return (
    <div className="flex flex-col gap-4">
      <TodayGreeting
        representative={view.representative}
        awaitsInfo={view.awaitsRepresentativeInfo}
        fetchedAt={fetchedAt}
        dailyResetAtMs={view.resets.daily.atMs}
        weeklyResetAtMs={view.resets.weekly.atMs}
        onOpenMotion={onOpenMotion}
      />
      {mid ? <ResetCountdownWidget dailyResetAtMs={view.resets.daily.atMs} weeklyResetAtMs={view.resets.weekly.atMs} /> : null}
      <div className={mid ? 'flex flex-col gap-4' : TWO_THIRDS_ROW}>
        <SharedContentWidget
          mapleIds={pageItems(view.sharedContentsByMapleId, shownPage, MAPLE_IDS_PER_PAGE)}
          named={total >= 2}
          page={shownPage}
          pageCount={pageCount}
          onPage={setPage}
        />
        <CrystalSalesWidget
          mapleIds={pageItems(view.crystalLimits, shownPage, MAPLE_IDS_PER_PAGE)}
          named={total >= 2}
          page={shownPage}
          pageCount={pageCount}
          onPage={setPage}
        />
      </div>
      <RemainingScheduleWidget rows={view.schedule} />
      {partyLast ? null : partyWidget}
      <div className={mid ? 'flex flex-col gap-4' : TWO_THIRDS_ROW}>
        <WeeklyIncomeWidget view={view.weeklyIncome} />
        <div className={mid ? 'grid grid-cols-2 gap-4' : 'flex min-w-0 flex-col gap-4'}>
          <TopPriceWidget className="flex-1" item={view.topItem} />
          <UnpricedWidget className="flex-1" count={view.unpricedCount} />
        </div>
      </div>
      {partyLast ? partyWidget : null}
    </div>
  )
}
