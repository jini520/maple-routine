'use client'

import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import {
  apiWindowRange,
  historyFloorDateKey,
  startWeekFloorDateKey,
  startWeekFloorMonthKey,
  startWeekFloorWeekKey,
} from '@maple-routine/core/features/cashbook/range'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { LedgerDataProvider } from '@maple-routine/core/features/ledger/LedgerDataProvider'
import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import { useLedgerRecords } from '@maple-routine/core/features/ledger/useLedgerRecords'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import {
  categoryTotalsBetween,
  characterTotalsBetween,
  huntTotalsBetween,
  totalsBetween,
  type DaysByDate,
} from '@maple-routine/core/features/stats/aggregate'
import { useFragmentMoves } from '@maple-routine/core/features/stats/fragment-query'
import { loadCumulativeStart, loadStatsImages, saveCumulativeStart } from '@maple-routine/core/features/stats/load'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import {
  formatBossProfitPeriodLabel,
  getAdjacentPeriodKey,
  getCurrentBossProfitPeriod,
  isLatestPeriod,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import { monthKeyOf } from '@maple-routine/core/lib/calendar'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { weeksBetween } from '@maple-routine/core/lib/record-scope'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { BossCycle } from '@maple-routine/core/types'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { FailedNotice } from '../../components/molecules/NoticeRow'
import { StatsBossCard } from '../../components/organisms/StatsBossCard'
import { StatsCategoryCard } from '../../components/organisms/StatsCategoryCard'
import { StatsCharacterCard } from '../../components/organisms/StatsCharacterCard'
import { StatsCumulativeCard } from '../../components/organisms/StatsCumulativeCard'
import { StatsHuntCard } from '../../components/organisms/StatsHuntCard'
import { StatsNetCard } from '../../components/organisms/StatsNetCard'
import { StatsTrendCard } from '../../components/organisms/StatsTrendCard'
import { StatusStrips } from '../../components/organisms/StatusStrips'
import { StatsBody } from '../../components/templates/StatsBody'
import { LedgerLoading } from '../ledger-loading'
import { useWebSession } from '../web-shell'

const NO_DAYS: DaysByDate = {}
const NO_MOVES: readonly never[] = []
const NO_IMAGES: ReadonlyMap<string, string> = new Map()

/**
 * 통계의 배선. 앱의 `StatsScreen` 과 같은 기간 상태 · 기록 읽기(가장 이른 조회일부터 오늘까지 한 번) · 조각 장부 · 수익 · 지출 회차로 카드
 * 여덟을 채운다. 카드의 값은 앱과 같은 core `features/stats` 가 센다.
 */
function StatsContent() {
  const faq = useFaqSheet('stats')
  // `now` 는 렌더당 한 번 만든다. 두 번 만들면 기간 경계를 사이에 두고 오늘과 기간 이름이 서로 다른 기간을 가리킬 수 있다.
  const now = new Date()
  const todayDateKey = getCurrentKstDateKey(now)
  const todayMonthKey = monthKeyOf(todayDateKey)
  const floorDateKey = historyFloorDateKey(todayDateKey)
  // 기록 시작일이 든 리셋 주의 목요일이 보이는 가장 이른 날이다. 그 앞의 보스 기록은 숨어서 보일 것이 없다.
  const dataStartDate = useDataStartDateStore((state) => state.startDateKey)
  const earliestDateKey = startWeekFloorDateKey(todayDateKey, dataStartDate)
  const ledger = useLedgerData()
  const fetchedAt = useRealtimeFetchedAt()

  const [cycle, setCycle] = useState<BossCycle>('weekly')
  const [periodKey, setPeriodKey] = useState(() => getCurrentBossProfitPeriod('weekly', now).periodKey)
  // 가장 이른 조회일부터 오늘까지 한 범위다. 누적 카드가 처음부터 더하므로 이 범위가 나머지 카드의 범위를 다 덮는다. `null` 은 아직 못
  // 읽었다는 뜻이다. 빈 기록(`{}`)과 갈라야 막대 자리를 세울 수 있다.
  const { days: loadedDays } = useLedgerDays({ from: floorDateKey, to: todayDateKey })
  const days = loadedDays ?? NO_DAYS
  // 사냥 수입 카드의 보유 조각을 세는 장부. 읽기 전에 0 으로 그리면 조각이 없다는 말로 읽힌다.
  const loadedMoves = useFragmentMoves()
  const moves = loadedMoves ?? NO_MOVES
  // 아직 안 받은 지난 날을 받는 동안(`filling`)은 값이 모자라다. `collecting` 은 받아 둔 달로 옮겨도 켜지는데 그때 값은 이미 맞다.
  // 새로 로그인한 브라우저는 누적 카드가 더하는 기간의 기록을 여기서 모두 받는다.
  const records = useLedgerRecords({ weeks: weeksBetween(earliestDateKey, todayDateKey), whole: ['cashbook'] })
  const loading = loadedDays === null || loadedMoves === null || ledger.status === 'filling' || records.state === 'loading'
  const [images, setImages] = useState<ReadonlyMap<string, string>>(NO_IMAGES)
  // 누적 순수익의 시작 날짜. 기억해 두어 다음에 열어도 같은 날부터 더한다.
  const [cumulativeStart, setCumulativeStart] = useState<string | null>(null)
  useEffect(() => {
    void loadCumulativeStart().then(setCumulativeStart)
  }, [])
  // 서버가 받은 뒤에 바꾼다. 먼저 바꾸면 받지 않았을 때 카드는 새 날짜부터 더하는데 다음에 열면 옛 날짜로 돌아간다.
  const changeCumulativeStart = useCallback(async (next: string) => {
    await saveCumulativeStart(next)
    setCumulativeStart(next)
  }, [])

  const ranges = useMemo(() => statsRanges(cycle, periodKey), [cycle, periodKey])

  // 층에 알리는 범위는 가계부와 같은 함수에서 나온다. 같은 범위면 층이 회차를 다시 열지 않아, 같은 달 안의 주 이동과 가계부 왕복은 조용하다.
  const viewMonthKey = cycle === 'weekly' ? monthKeyOf(periodKey) : periodKey
  const { requestDateRange } = ledger
  useEffect(() => {
    requestDateRange(apiWindowRange(viewMonthKey, todayDateKey))
  }, [requestDateRange, viewMonthKey, todayDateKey])

  // KST 자정을 넘기면 다시 그린다. `now` 가 렌더의 값이라 안 그리면 오늘이 어제에 머문다.
  useResetBoundaryTick()

  const { current: currentRange, trend } = ranges
  const characters = useMemo(() => characterTotalsBetween(days, currentRange), [days, currentRange])
  const incomeItems = useMemo(() => categoryTotalsBetween(days, currentRange, 'income'), [days, currentRange])
  const expenseItems = useMemo(() => categoryTotalsBetween(days, currentRange, 'expense'), [days, currentRange])
  const hunt = useMemo(() => huntTotalsBetween(days, currentRange, moves), [days, currentRange, moves])
  // 캐릭터 줄은 메모돼 있어 기간이나 읽은 값이 바뀔 때만 그림을 다시 찾는다.
  useEffect(() => {
    let alive = true
    void loadStatsImages(characters).then((loaded) => {
      if (alive) setImages(loaded)
    })
    return () => {
      alive = false
    }
  }, [characters])

  const label = formatBossProfitPeriodLabel(cycle, periodKey, now)
  const isLatest = isLatestPeriod(cycle, periodKey, now)
  const isEarliest =
    cycle === 'weekly'
      ? periodKey <= startWeekFloorWeekKey(todayMonthKey, dataStartDate)
      : periodKey <= startWeekFloorMonthKey(todayMonthKey, dataStartDate)
  const unit = cycle === 'weekly' ? '주' : '달'

  function selectCycle(next: BossCycle): void {
    setCycle(next)
    setPeriodKey(getCurrentBossProfitPeriod(next, now).periodKey)
  }

  return (
    <StatsBody
      faq={faq}
      caption={formatFetchedAt(fetchedAt)}
      head={{
        cycle,
        onSelectCycle: selectCycle,
        period: {
          primary: label.primary,
          secondary: label.secondary,
          // 주간 이름은 연도가 없어 해를 넘겨 거슬러 올라가면 어느 해인지가 사라진다. 가계부와 같은 규칙이다.
          year: cycle === 'weekly' && periodKey.slice(0, 4) !== todayDateKey.slice(0, 4) ? periodKey.slice(0, 4) : null,
          prev: { label: `이전 ${unit}`, disabled: isEarliest, onClick: () => setPeriodKey(getAdjacentPeriodKey(cycle, periodKey, 'prev')) },
          next: { label: `다음 ${unit}`, disabled: isLatest, onClick: () => setPeriodKey(getAdjacentPeriodKey(cycle, periodKey, 'next')) },
          jumpForward: {
            label: cycle === 'weekly' ? '이번 주로 이동' : '이번 달로 이동',
            disabled: isLatest,
            onClick: () => setPeriodKey(getCurrentBossProfitPeriod(cycle, now).periodKey),
          },
        },
      }}
      failed={records.state === 'failed' ? <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={records.retry} /> : undefined}
      cards={
        loading
          ? null
          : {
              net: <StatsNetCard totals={totalsBetween(days, currentRange)} />,
              trend: <StatsTrendCard days={days} cycle={cycle} trend={trend} />,
              characters: <StatsCharacterCard rows={characters} images={images} />,
              income: <StatsCategoryCard title="수입 내역" side="income" items={incomeItems} />,
              bosses: <StatsBossCard days={days} range={currentRange} />,
              expense: <StatsCategoryCard title="지출 내역" side="expense" items={expenseItems} />,
              hunt: <StatsHuntCard totals={hunt} />,
              cumulative: (
                <StatsCumulativeCard
                  days={days}
                  cycle={cycle}
                  periodKey={periodKey}
                  // 기억한 날이 보이는 가장 이른 날보다 이르면 그 날부터 보인다. 기억한 값은 그대로 두어 시작일을 앞당기면 돌아온다.
                  startDateKey={cumulativeStart !== null && cumulativeStart < earliestDateKey ? earliestDateKey : cumulativeStart}
                  earliest={earliestDateKey}
                  latest={todayDateKey}
                  onChangeStart={changeCumulativeStart}
                />
              ),
            }
      }
    />
  )
}

/**
 * 통계 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 회차 주인과 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 회차가 돈다.
 * 회차 주인은 앱처럼 화면 밖에 두어, 불러오는 창과 본문이 같은 회차를 본다.
 */
export function StatsHost() {
  const { access } = useWebSession()
  if (access !== 'ready') return null
  return (
    <LedgerDataProvider>
      <StatusStrips page="stats" />
      <StatsContent />
      <LedgerLoading />
    </LedgerDataProvider>
  )
}
