'use client'

import { loadTrackedCharacters } from '@maple-routine/core/features/cashbook/records'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useTradeHistory } from '@maple-routine/core/features/trade-history/query'
import { defaultTradePeriod, filterTradeRows, tradeSectionsOf, type TradeFilter, type TradeRow } from '@maple-routine/core/features/trade-history/rows'
import { tradeTargetOf } from '@maple-routine/core/features/trade-history/target'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { FailedNotice } from '../../../components/molecules/NoticeRow'
import type { SelectRowOption } from '../../../components/organisms/CashbookFields'
import { TradeDetailModal } from '../../../components/organisms/TradeDetailModal'
import { TradeFilterCard } from '../../../components/organisms/TradeFilterCard'
import { TradeHistoryBody } from '../../../components/templates/TradeHistoryBody'
import { handOffTrade } from '../../../features/cashbook/trade-handoff'
import { useWebSession } from '../../web-shell'

/** 캐릭터 칸의 `전체` 값. 보기 값은 `ownerKeyOf` 의 모양(`character:…` · `account:…`)이라 겹치지 않는다 */
const ALL_OWNERS = 'all'

/**
 * 거래 내역의 배선. 앱의 `TradeHistoryScreen` 과 같은 쿼리(core `useTradeHistory`)를 읽고, 같은 필터 · 날짜 묶음 함수로 목록을 낸다.
 */
function TradeHistoryContent() {
  const faq = useFaqSheet('trade-history')
  const fetchedAt = useRealtimeFetchedAt()
  const router = useRouter()
  // 페이지를 열 때의 오늘. 열 때마다 처음 값으로 서므로 자정을 넘겨도 기간을 옮기지 않는다.
  const [todayDateKey] = useState(() => getCurrentKstDateKey(new Date()))
  const { data, failed, retry } = useTradeHistory(todayDateKey)
  const [filter, setFilter] = useState<TradeFilter>(() => ({ ...defaultTradePeriod(todayDateKey), side: 'all', owner: null, query: '' }))
  const [opened, setOpened] = useState<TradeRow | null>(null)
  /** 캐릭터 칸의 월드 엠블럼을 찾을 캐릭터. 가계부 창과 같은 목록이다 */
  const [characters, setCharacters] = useState<ReadonlyArray<{ readonly ocid: string; readonly worldKey: string | null }>>([])

  useEffect(() => {
    void loadTrackedCharacters().then(setCharacters, () => undefined)
  }, [])

  function update(patch: Partial<TradeFilter>): void {
    setFilter((current) => ({ ...current, ...patch }))
  }

  // 메이플 ID 는 엠블럼 자리를 두지 않는다. 추적을 그만둔 캐릭터는 엠블럼 없이 자리만 둬 이름이 캐릭터끼리 같은 자리에서 시작한다.
  const ownerOptions: SelectRowOption[] = [
    { value: ALL_OWNERS, label: '전체' },
    ...(data?.owners ?? []).map(({ value, label, owner }) => ({
      value,
      label,
      worldKey: owner.kind === 'character' ? (characters.find((character) => character.ocid === owner.ocid)?.worldKey ?? null) : undefined,
    })),
  ]

  function goToTrade(row: TradeRow): void {
    setOpened(null)
    // 가계부 페이지로 간다. 고친 뒤에도 가계부에 남고, 거래 내역을 다시 열면 고친 기록이 반영되어 있다.
    handOffTrade(tradeTargetOf(row))
    router.push('/cashbook')
  }

  return (
    <>
      <TradeHistoryBody
        faq={faq}
        caption={formatFetchedAt(fetchedAt)}
        side={filter.side}
        onSelectSide={(side) => update({ side })}
        filters={(place) => (
          <TradeFilterCard
            place={place}
            from={filter.from}
            to={filter.to}
            todayDateKey={todayDateKey}
            floorDateKey={data?.floorDateKey ?? filter.from}
            onChangeFrom={(from) => update({ from })}
            onChangeTo={(to) => update({ to })}
            ownerOptions={ownerOptions}
            owner={filter.owner ?? ALL_OWNERS}
            onSelectOwner={(value) => update({ owner: value === ALL_OWNERS ? null : value })}
            query={filter.query}
            onChangeQuery={(query) => update({ query })}
          />
        )}
        failed={failed ? <FailedNotice title="거래 내역을 불러오지 못했습니다" onRetry={retry} /> : undefined}
        sections={data === null ? null : tradeSectionsOf(filterTradeRows(data.rows, filter), todayDateKey)}
        onOpenRow={setOpened}
      />
      {opened === null ? null : (
        <TradeDetailModal row={opened} todayDateKey={todayDateKey} onGoToTrade={() => goToTrade(opened)} onClose={() => setOpened(null)} />
      )}
    </>
  )
}

/** 거래 내역 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 붙인다. 그 전에 붙이면 빈 저장소를 읽은 목록이 선다 */
export function TradesHost() {
  const { access } = useWebSession()
  if (access !== 'ready') return null
  return <TradeHistoryContent />
}
