'use client'

import { dayColumnsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import { apiWindowRange, monthWindow } from '@maple-routine/core/features/cashbook/range'
import { dayTotalsOf, type DayRecord } from '@maple-routine/core/features/cashbook/records'
import { useCashbookPeriod } from '@maple-routine/core/features/cashbook/use-cashbook-period'
import { useMonthDays } from '@maple-routine/core/features/cashbook/use-month-days'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { LedgerDataProvider } from '@maple-routine/core/features/ledger/LedgerDataProvider'
import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useRefreshProgress } from '@maple-routine/core/features/refresh/progress'
import { WEEKDAY_LABELS_RESET, formatDayLabel, monthIncomeMax, monthKeyOf, periodTotals } from '@maple-routine/core/lib/calendar'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { useEffect, useState } from 'react'

import { CalendarGrid } from '../../components/organisms/CalendarGrid'
import { KeyLostRecordModal } from '../../components/organisms/KeyLostRecordModal'
import { LedgerDayColumns } from '../../components/organisms/LedgerDayColumns'
import { LoadingWindow } from '../../components/organisms/LoadingWindow'
import { PeriodSummary } from '../../components/organisms/PeriodSummary'
import { CashbookBody } from '../../components/templates/CashbookBody'
import { useWebSession } from '../web-shell'

const NO_RECORDS: readonly DayRecord[] = []
/** 이만큼 끌고 나서야 불러오는 창을 띄운다. 원장이 이미 찬 회차는 몇백 밀리초에 끝나 그 사이 창을 세우면 번쩍일 뿐이다. 앱과 같은 값이다 */
const SHOW_AFTER_MS = 400
/** 빈 열 안내의 둘째 줄. 웹은 머리 줄의 버튼이 기록을 더하는 곳이다. 떠 있는 ＋ 는 머리 줄이 안 보일 때만 선다 */
const EMPTY_HINT = '‘＋ 기록 추가’ 를 눌러 적어 보세요'

/**
 * 수익 · 지출 회차가 지난 날을 채우는 동안의 불러오는 창. 앱의 `LedgerLoadingModal` 과 같은 때에 선다. 길이를 모르는 회차는 400ms 를 끌고
 * 나서야 서고, 시작 전에 오래 걸릴 것을 안 회차는 곧장 선다.
 */
function LedgerLoading() {
  const { status, knownLong } = useLedgerData()
  const done = useRefreshProgress((state) => state.done)
  const total = useRefreshProgress((state) => state.total)
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (status !== 'filling' || knownLong) return
    const timer = setTimeout(() => setSlow(true), SHOW_AFTER_MS)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [status, knownLong])

  if (status !== 'filling' || !(knownLong || slow)) return null
  return <LoadingWindow title="기록을 불러오고 있어요" done={done} total={total} />
}

/**
 * 가계부의 배선. 앱의 `CashbookScreen` 과 같은 기간 상태(core `useCashbookPeriod`) · 달 읽기(`useMonthDays`) · 수익 · 지출 회차
 * (`LedgerDataProvider`)로 기간 합계 · 달력 · 고른 날의 두 열을 채운다. 줄의 겉모습과 두 열은 core `day-rows` 가 정한다.
 */
function CashbookContent() {
  const faq = useFaqSheet('cashbook')
  // `now` 는 렌더당 한 번 만든다. 두 번 만들면 기간 경계를 사이에 두고 오늘과 기간 이름이 서로 다른 기간을 가리킬 수 있다.
  const now = new Date()
  const period = useCashbookPeriod(now)
  const { isWeekly, selectedDateKey, todayDateKey, todayMonthKey, weeks, heatMonthKey, heatWeeks } = period
  const ledger = useLedgerData()
  const fetchedAt = useRealtimeFetchedAt()
  /** 펼친 줄. 한 번에 하나다. 줄의 신원이 날짜를 안 들어 날 · 기간을 바꿀 때 접는다 */
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [keyLostMapleId, setKeyLostMapleId] = useState<string | null>(null)

  // 창 전체를 층에 알린다. 그 범위의 강화 사용 내역을 층이 넥슨에서 받는다. 보이는 격자만 알리면 이웃 달로 옮겼을 때 그릴 것이 없다.
  const { requestDateRange } = ledger
  useEffect(() => {
    requestDateRange(apiWindowRange(heatMonthKey, todayDateKey))
  }, [heatMonthKey, todayDateKey, requestDateRange])

  // KST 자정을 넘기면 다시 그린다. `now` 가 렌더의 값이라 안 그리면 오늘이 어제에 머문다.
  useResetBoundaryTick()

  const monthDays = useMonthDays({ viewMonthKey: heatMonthKey, todayMonthKey, paused: ledger.collecting })
  // 고른 날이 창 밖이면(이번 달 격자의 다음 달 칸) 그 날만 따로 읽는다.
  const selectedInWindow = monthWindow(heatMonthKey, todayMonthKey).includes(monthKeyOf(selectedDateKey))
  const outsideDay = useLedgerDays({ from: selectedDateKey, to: selectedDateKey }, !selectedInWindow && !ledger.collecting)
  const cachedDayRecords = monthDays.recordsOn(selectedDateKey)
  const outsideDayRecords = selectedInWindow || outsideDay.days === null ? null : (outsideDay.days[selectedDateKey] ?? NO_RECORDS)
  // 아직 안 읽은 날과 읽었더니 없는 날은 다르다. 안 가르면 들어오자마자 빈 열이 한 번 번쩍인다.
  const dayLoading = cachedDayRecords === null && outsideDayRecords === null
  const dayRecords = cachedDayRecords ?? outsideDayRecords ?? NO_RECORDS
  const amounts = monthDays.amounts
  const sums = periodTotals(weeks, amounts)

  function selectDate(dateKey: string): void {
    setExpandedKey(null)
    period.selectDate(dateKey)
  }

  function movePeriod(delta: -1 | 1): void {
    setExpandedKey(null)
    period.movePeriod(delta)
  }

  function goToToday(): void {
    setExpandedKey(null)
    period.goToToday()
  }

  return (
    <>
      <CashbookBody
        faq={faq}
        caption={formatFetchedAt(fetchedAt)}
        head={{
          view: isWeekly ? 'weekly' : 'monthly',
          onSelectView: (view) => (view === 'weekly' ? period.showWeekly() : period.showMonthly()),
          period: {
            primary: period.label.primary,
            secondary: period.label.secondary,
            year: period.year,
            prev: { label: isWeekly ? '이전 주' : '이전 달', disabled: period.isEarliest, onClick: () => movePeriod(-1) },
            next: { label: isWeekly ? '다음 주' : '다음 달', disabled: period.isLatest, onClick: () => movePeriod(1) },
            jumpForward: { label: isWeekly ? '이번 주로 이동' : '이번 달로 이동', disabled: period.isLatest, onClick: goToToday },
          },
        }}
        summary={<PeriodSummary incomeMeso={sums.incomeMeso} expenseMeso={sums.expenseMeso} />}
        calendar={
          <CalendarGrid
            weeks={weeks}
            selectedDateKey={selectedDateKey}
            todayDateKey={todayDateKey}
            amounts={amounts}
            weekdayLabels={isWeekly ? WEEKDAY_LABELS_RESET : undefined}
            // 열지도 기준은 그 달 격자(`heatWeeks`)다. 주간이 받은 이레로 내면 아무것도 안 한 주도 한 칸이 새까매진다.
            incomeMax={monthIncomeMax(heatWeeks, amounts)}
            onSelectDate={selectDate}
          />
        }
        day={
          dayLoading ? null : (
            <LedgerDayColumns
              label={formatDayLabel(selectedDateKey)}
              columns={dayColumnsOf(dayRecords)}
              totals={dayTotalsOf(dayRecords)}
              expandedKey={expandedKey}
              emptyHint={EMPTY_HINT}
              onToggle={(key) => setExpandedKey((current) => (current === key ? null : key))}
              onKeyLost={setKeyLostMapleId}
            />
          )
        }
      />
      {keyLostMapleId === null ? null : <KeyLostRecordModal mapleId={keyLostMapleId} onClose={() => setKeyLostMapleId(null)} />}
    </>
  )
}

/**
 * 가계부 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 회차 주인과 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 회차가 돈다.
 * 회차 주인은 앱처럼 화면 밖에 두어, 불러오는 창과 본문이 같은 회차를 본다.
 */
export function CashbookHost() {
  const { access } = useWebSession()
  if (access !== 'ready') return null
  return (
    <LedgerDataProvider>
      <CashbookContent />
      <LedgerLoading />
    </LedgerDataProvider>
  )
}
