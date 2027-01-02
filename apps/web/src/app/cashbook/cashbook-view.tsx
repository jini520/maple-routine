import { dayColumnsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { mergeDayRows } from '@maple-routine/core/features/cashbook/merged-rows'
import { dayTotalsOf, type DayRecord, type EnhancedItem, type ManualDayRecord } from '@maple-routine/core/features/cashbook/records'
import type { useCashbookPeriod } from '@maple-routine/core/features/cashbook/use-cashbook-period'
import { WEEKDAY_LABELS_RESET, formatDayLabel, monthIncomeMax, periodTotals, type CalendarAmounts } from '@maple-routine/core/lib/calendar'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { ShoppingCart } from 'lucide-react'
import type { RefObject } from 'react'

import { ProfitIcon } from '../../components/atoms/icons'
import { FailedNotice } from '../../components/molecules/NoticeRow'
import { AddMenu, type AddMenuItem } from '../../components/organisms/AddMenu'
import { CalendarGrid } from '../../components/organisms/CalendarGrid'
import { LedgerDayColumns } from '../../components/organisms/LedgerDayColumns'
import { PeriodSummary } from '../../components/organisms/PeriodSummary'
import { SpeedDial } from '../../components/organisms/SpeedDial'
import { CashbookBody } from '../../components/templates/CashbookBody'
import { useFrame } from '../../frame/use-frame'

/** 빈 열 안내의 둘째 줄. 넓은 폭은 제목 줄의 버튼이, 1024 미만은 떠 있는 ＋ 가 기록을 더하는 곳이다 */
export const EMPTY_HINT = { wide: '‘＋ 기록 추가’ 를 눌러 적어 보세요', narrow: '아래 ＋ 를 눌러 적어 보세요' } as const

/** 기록 추가 메뉴. 앱의 떠 있는 ＋ 와 같은 두 항목이다 */
export const RECORD_ITEMS: readonly AddMenuItem<'income' | 'spend'>[] = [
  { key: 'income', label: '수입', description: '사냥 · 아이템 판매 등을 기록', icon: ProfitIcon },
  { key: 'spend', label: '지출', description: '컨텐츠 · 아이템 구매 등을 기록', icon: ShoppingCart },
]

export interface CashbookViewProps {
  readonly faq: FaqSheetContent | null
  readonly fetchedAt: Parameters<typeof formatFetchedAt>[0]
  readonly period: ReturnType<typeof useCashbookPeriod>
  /** 날마다의 수입 · 지출. 받기 전에는 빈 값이다 */
  readonly amounts: CalendarAmounts
  /** 고른 날의 기록. 아직 읽지 못했으면 `null` 이고 자리를 비운다 */
  readonly dayRecords: readonly DayRecord[] | null
  /** 펼친 줄. 한 번에 하나다 */
  readonly expandedKey: string | null
  /** 기록을 받지 못했으면 다시 받는 함수. 있으면 안내만 서고 `기록 추가` 도 서지 않는다 */
  readonly onRetry?: () => void
  /** 넓은 폭의 `기록 추가` 를 감싼 요소. 화면 밖으로 굴러 나갔는지 배선이 본다 */
  readonly addRef?: RefObject<HTMLSpanElement | null>
  /** 기록 추가 메뉴를 연 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly menuOpened?: boolean
  readonly onAdd: (kind: 'income' | 'spend') => void
  readonly onMovePeriod: (delta: -1 | 1) => void
  readonly onToday: () => void
  readonly onSelectDate: (dateKey: string) => void
  readonly onToggleRow: (key: string) => void
  readonly onOpenRecord: (entry: ManualDayRecord) => void
  /** 고치는 창을 열 수 있는 기록인가 */
  readonly canOpenRecord: (entry: ManualDayRecord) => boolean
  readonly onOpenEnhancedItem: (item: EnhancedItem) => void
}

/**
 * 가계부 페이지의 그리는 부분. 기간 상태와 받은 기록으로 기간 합계 · 달력 · 고른 날의 두 열을 채운다. 1024 미만은 떠 있는 ＋ 도 함께 그린다.
 * 기록은 배선(`CashbookHost`)이 읽고, 튜토리얼의 데모 화면은 지어낸 기록을 준다.
 *
 * @example <CashbookView faq={faq} fetchedAt={fetchedAt} period={period} amounts={amounts} dayRecords={dayRecords} … />
 */
export function CashbookView({ addRef, ...props }: CashbookViewProps) {
  const { period, amounts, dayRecords, onRetry } = props
  const { isWeekly, weeks } = period
  const sums = periodTotals(weeks, amounts)
  const wide = useFrame() === 'wide'
  const body = (
    <CashbookBody
      faq={props.faq}
      caption={formatFetchedAt(props.fetchedAt)}
      actions={
        !wide || onRetry !== undefined ? undefined : (
          <span ref={addRef} className="flex">
            <AddMenu label="기록 추가" triggerLabel="기록 추가" items={RECORD_ITEMS} onSelect={props.onAdd} opened={props.menuOpened} />
          </span>
        )
      }
      head={{
        view: isWeekly ? 'weekly' : 'monthly',
        onSelectView: (view) => (view === 'weekly' ? period.showWeekly() : period.showMonthly()),
        period: {
          primary: period.label.primary,
          secondary: period.label.secondary,
          year: period.year,
          prev: { label: isWeekly ? '이전 주' : '이전 달', disabled: period.isEarliest, onClick: () => props.onMovePeriod(-1) },
          next: { label: isWeekly ? '다음 주' : '다음 달', disabled: period.isLatest, onClick: () => props.onMovePeriod(1) },
          jumpForward: { label: isWeekly ? '이번 주로 이동' : '이번 달로 이동', disabled: period.isLatest, onClick: props.onToday },
        },
      }}
      failed={onRetry === undefined ? undefined : <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={onRetry} />}
      summary={<PeriodSummary incomeMeso={sums.incomeMeso} expenseMeso={sums.expenseMeso} />}
      calendar={
        <CalendarGrid
          weeks={weeks}
          selectedDateKey={period.selectedDateKey}
          todayDateKey={period.todayDateKey}
          amounts={amounts}
          weekdayLabels={isWeekly ? WEEKDAY_LABELS_RESET : undefined}
          // 열지도 기준은 그 달 격자(`heatWeeks`)다. 주간이 받은 이레로 내면 아무것도 안 한 주도 한 칸이 새까매진다.
          incomeMax={monthIncomeMax(period.heatWeeks, amounts)}
          earliestDateKey={period.earliestDateKey}
          onSelectDate={props.onSelectDate}
        />
      }
      day={
        dayRecords === null ? null : (
          <LedgerDayColumns
            label={formatDayLabel(period.selectedDateKey)}
            columns={dayColumnsOf(dayRecords)}
            rows={mergeDayRows(dayRecords)}
            totals={dayTotalsOf(dayRecords)}
            expandedKey={props.expandedKey}
            emptyHint={wide ? EMPTY_HINT.wide : EMPTY_HINT.narrow}
            onToggle={props.onToggleRow}
            onOpenRecord={props.onOpenRecord}
            canOpenRecord={props.canOpenRecord}
            onOpenEnhancedItem={props.onOpenEnhancedItem}
          />
        )
      }
    />
  )
  return (
    <>
      {body}
      {wide || onRetry !== undefined ? null : <SpeedDial label="기록 추가" items={RECORD_ITEMS} onSelect={props.onAdd} opened={props.menuOpened} />}
    </>
  )
}
