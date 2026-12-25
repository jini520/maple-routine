'use client'

import { loadSheetAccounts, type SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import { dayColumnsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import { mergeDayRows } from '@maple-routine/core/features/cashbook/merged-rows'
import { apiWindowRange, monthWindow } from '@maple-routine/core/features/cashbook/range'
import { loadMesoRate } from '@maple-routine/core/features/cashbook/meso-rate'
import { removeManualRecord, saveIncomeRecord, saveIncomeRecords, saveRecordEdit, saveSpendRecord } from '@maple-routine/core/features/cashbook/record-actions'
import {
  dayTotalsOf,
  exchangeSpendViewOf,
  loadFragmentStorage,
  loadHexaOwnerOf,
  loadHexaStorageChecks,
  loadHexaStorages,
  loadHuntCoreFloors,
  loadHuntCoreStorage,
  loadHuntFragmentFloor,
  loadLastBossIncomeTransfers,
  loadLastEpicDungeonRewards,
  loadLastHunts,
  loadLastPointRate,
  loadTypedMesoRates,
  loadTrackedCharacters,
  nextLastBossIncomeTransfers,
  nextLastEpicDungeonRewards,
  nextLastHunts,
  nextTypedMesoRates,
  type DayRecord,
  type EnhancedItem,
  type IncomeDraft,
  type IncomeSheetState,
  type ManualDayRecord,
  type SpendDraft,
  type SpendSheetState,
} from '@maple-routine/core/features/cashbook/records'
import { loadRememberedLevels } from '@maple-routine/core/features/cashbook/remembered-levels'
import { useCashbookPeriod } from '@maple-routine/core/features/cashbook/use-cashbook-period'
import { useMonthDays } from '@maple-routine/core/features/cashbook/use-month-days'
import { loadWeekCrystalMeso } from '@maple-routine/core/features/cashbook/week-crystal'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { LedgerDataProvider } from '@maple-routine/core/features/ledger/LedgerDataProvider'
import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import { useLedgerRecords } from '@maple-routine/core/features/ledger/useLedgerRecords'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useRecordGroupReceived } from '@maple-routine/core/features/server-sync/scope'
import { WEEKDAY_LABELS_RESET, formatDayLabel, monthIncomeMax, monthKeyOf, periodTotals, type CalendarAmounts } from '@maple-routine/core/lib/calendar'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { weeksOfMonth } from '@maple-routine/core/lib/record-scope'
import type { HexaStorageChecks } from '@maple-routine/core/storage/hexa-storage-checks'
import type { LastBossIncomeTransfers } from '@maple-routine/core/storage/last-boss-income-transfers'
import type { LastEpicDungeonRewards } from '@maple-routine/core/storage/last-epic-dungeon-rewards'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import type { TypedMesoRates } from '@maple-routine/core/storage/typed-meso-rates'
import { ShoppingCart } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { ProfitIcon } from '../../components/atoms/icons'
import { FailedNotice } from '../../components/molecules/NoticeRow'
import { AddMenu, type AddMenuItem } from '../../components/organisms/AddMenu'
import { CalendarGrid } from '../../components/organisms/CalendarGrid'
import type { CashbookCharacter } from '../../components/organisms/CashbookFields'
import { CashbookModal, isWebIncomeKey, isWebSpendRecord, type CashbookEditing } from '../../components/organisms/CashbookModal'
import { DropPriceEntryModal } from '../../components/organisms/DropPriceEntryModal'
import { EnhancementCorrectionModal } from '../../components/organisms/EnhancementCorrectionModal'
import { LedgerDayColumns } from '../../components/organisms/LedgerDayColumns'
import { PeriodSummary } from '../../components/organisms/PeriodSummary'
import { SpeedDial } from '../../components/organisms/SpeedDial'
import { CashbookBody } from '../../components/templates/CashbookBody'
import { clearTradeHandoff, peekTradeHandoff } from '../../features/cashbook/trade-handoff'
import { useInventoryWindowStore } from '../../features/inventory/window-store'
import { useFrame } from '../../frame/use-frame'
import { useBackClosesWindow } from '../../navigation/phone-pages'
import { LedgerLoading } from '../ledger-loading'
import { useWebSession } from '../web-shell'

const NO_RECORDS: readonly DayRecord[] = []
const NO_AMOUNTS: CalendarAmounts = {}
/** 빈 열 안내의 둘째 줄. 웹은 머리 줄의 버튼이 기록을 더하는 곳이다. 떠 있는 ＋ 는 머리 줄이 안 보일 때만 선다 */
const EMPTY_HINT = '‘＋ 기록 추가’ 를 눌러 적어 보세요'

/** 기록 추가 메뉴. 앱의 떠 있는 ＋ 와 같은 두 항목이다 */
const RECORD_ITEMS: readonly AddMenuItem<'income' | 'spend'>[] = [
  { key: 'income', label: '수입', description: '사냥 · 아이템 판매 등을 기록', icon: ProfitIcon },
  { key: 'spend', label: '지출', description: '컨텐츠 · 아이템 구매 등을 기록', icon: ShoppingCart },
]

/**
 * 고치는 창이 여는 기록. 수입으로 저장된 메소마켓 환전은 그 기록을 적은 지출 폼으로 열도록 지출 모양으로 바꾼다. 앱의 시트와 같은 규칙이다.
 */
function editingOf(entry: ManualDayRecord): CashbookEditing {
  if (entry.kind === 'spend') return { kind: 'spend', record: entry.record }
  if (entry.record.exchange !== undefined) return { kind: 'spend', record: exchangeSpendViewOf(entry.record) }
  return { kind: 'income', record: entry.record }
}

/** 고치는 창을 열 수 있는 손입력 기록. 웹에 그 기록을 여는 폼이 있어야 한다 */
function canOpenOnWeb(entry: ManualDayRecord): boolean {
  const editing = editingOf(entry)
  return editing.kind === 'income' ? isWebIncomeKey(editing.record.category) : isWebSpendRecord(editing.record)
}

/** 기록이 적힌 날 */
function recordDateKeyOf(entry: ManualDayRecord): string {
  return entry.kind === 'spend' ? entry.record.spentOn : entry.record.earnedOn
}

/** 주간 보스 수입 이전의 체크가 부르는 그 주 결정석 몫. 모듈에 두어야 폼의 조회가 렌더마다 다시 돌지 않는다 */
function loadWeekCrystal(ocid: string, dateKey: string, onWait: () => void): Promise<number> {
  return loadWeekCrystalMeso(ocid, dateKey, new Date(), onWait)
}

/** 열린 기록 창. 새 기록은 수입 · 지출 가운데 무엇인지, 고치기는 그 기록이다 */
type RecordWindow = { readonly kind: 'income' | 'spend' } | { readonly kind: 'edit'; readonly entry: ManualDayRecord }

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
  // 새로 로그인한 브라우저는 보는 달의 기록을 여기서 받는다. 받기 전에는 금액 · 목록을 그리지 않는다.
  const records = useLedgerRecords({ weeks: weeksOfMonth(heatMonthKey), whole: ['cashbook'] })
  // 창은 달이 아니라 가계부 묶음을 본다. 창을 연 채 받지 않은 달로 옮겨도 닫히지 않는다.
  const canEnter = useRecordGroupReceived('cashbook')
  const fetchedAt = useRealtimeFetchedAt()
  /** 펼친 줄. 한 번에 하나다. 줄의 신원이 날짜를 안 들어 날 · 기간을 바꿀 때 접는다 */
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  /** 보정 창이 연 강화 장비 칸. 창은 고른 날의 줄에서만 열려 그 날이 강화한 날이다 */
  const [correctingItem, setCorrectingItem] = useState<EnhancedItem | null>(null)
  /** 거래 내역의 `거래로 이동` 이 넘긴 기록. 들어올 때 한 번 본다 */
  const [arrival] = useState(peekTradeHandoff)
  // 넘긴 기록이 손입력이면 그 수정 창으로, 드롭이면 그 한 건의 가격 창으로 들어온다.
  const [recordWindow, setRecordWindow] = useState<RecordWindow | null>(() =>
    arrival?.kind === 'entry' && canOpenOnWeb(arrival.entry) ? { kind: 'edit', entry: arrival.entry } : null,
  )
  // 받는 중이라 창이 아직 서지 않은 동안은 뒤로 가기가 페이지를 떠난다.
  useBackClosesWindow(recordWindow !== null && canEnter, useFrame() === 'phone', () => setRecordWindow(null))
  const [priceDrop, setPriceDrop] = useState(() => (arrival?.kind === 'drop' ? arrival : null))
  /** 창의 캐릭터 고르개 · 메이플 ID 보기 · 메포 시세 기본값. 들어올 때 한 번 읽는다. 추적 목록이 창을 여는 사이에 바뀌지 않는다 */
  const [characters, setCharacters] = useState<readonly CashbookCharacter[]>([])
  const [accounts, setAccounts] = useState<readonly SheetAccount[]>([])
  const [lastPointRate, setLastPointRate] = useState<number | null>(null)
  /** 캐릭터별 마지막 사냥. 저장한 사냥이 다음 새 사냥의 기본값이라 저장할 때 다시 읽지 않고 저장과 같은 규칙으로 든다 */
  const [lastHunts, setLastHunts] = useState<LastHunts>({})
  const [typedMesoRates, setTypedMesoRates] = useState<TypedMesoRates>({})
  /** 보내는 캐릭터별 마지막 주간 보스 수입 이전. 사냥과 같은 까닭으로 저장과 같은 규칙으로 든다 */
  const [lastBossIncomeTransfers, setLastBossIncomeTransfers] = useState<LastBossIncomeTransfers>({})
  /** 던전마다 마지막 에픽던전 리워드. 사냥과 같은 까닭으로 저장과 같은 규칙으로 든다 */
  const [lastEpicDungeonRewards, setLastEpicDungeonRewards] = useState<LastEpicDungeonRewards>({})
  /** 새 헥사 폼의 두 체크(보관 사용 · 보관 몫도 지출). 사냥과 같은 까닭으로 저장한 값을 든다 */
  const [hexaStorageChecks, setHexaStorageChecks] = useState<HexaStorageChecks>({ useStorage: false, storageAsSpend: false })
  /** 제목 줄의 `＋ 기록 추가`. 이것이 화면 밖으로 굴러 나가면 오른쪽 아래 ＋ 가 선다 */
  const addRef = useRef<HTMLSpanElement>(null)

  // 넘긴 기록의 날짜가 든 기간으로 옮겨 그 날을 고르고, 받은 기록은 곧바로 지운다.
  useEffect(() => {
    if (arrival === null) return
    clearTradeHandoff()
    period.showDate(arrival.dateKey)
    // 들어올 때 한 번만 돈다. `period` 는 그릴 때마다 새 묶음이라 넣으면 고른 날을 되돌린다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    void loadTrackedCharacters().then(setCharacters)
    void loadSheetAccounts().then(setAccounts, () => undefined)
    void loadLastPointRate().then(setLastPointRate)
    void loadLastHunts().then(setLastHunts)
    void loadTypedMesoRates().then(setTypedMesoRates)
    void loadLastBossIncomeTransfers().then(setLastBossIncomeTransfers)
    void loadLastEpicDungeonRewards().then(setLastEpicDungeonRewards)
    void loadHexaStorageChecks().then(setHexaStorageChecks)
  }, [])

  /**
   * 새 수입 기록의 저장. 토스트와 다시 던지기는 core `record-actions` 가 한다. 방금 적은 사냥과 친 메소 획득량이 그 캐릭터의 다음
   * 기본값이다
   */
  async function saveIncome(draft: IncomeDraft, sheet: IncomeSheetState = {}): Promise<void> {
    await saveIncomeRecord(draft, sheet)
    setLastHunts((current) => nextLastHunts(draft, current))
    setTypedMesoRates((current) => nextTypedMesoRates(draft, sheet, current))
  }

  /** 새 지출 기록의 저장. 메포 시세 · 헥사 체크 · 수입 이전 · 에픽던전 리워드는 방금 저장한 값이 다음 새 기록의 기본값이다 */
  async function saveSpend(draft: SpendDraft, sheet: SpendSheetState = {}): Promise<void> {
    await saveSpendRecord(draft, sheet)
    if (draft.pointPer100mMeso !== null) setLastPointRate(draft.pointPer100mMeso)
    if (draft.hexa !== null) setHexaStorageChecks({ useStorage: draft.hexa.useStorage, storageAsSpend: draft.hexa.storageAsSpend })
    setLastBossIncomeTransfers((current) => nextLastBossIncomeTransfers(draft, sheet, current))
    setLastEpicDungeonRewards((current) => nextLastEpicDungeonRewards(draft, current))
  }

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
  const dayLoading = records.state !== 'ready' || (cachedDayRecords === null && outsideDayRecords === null)
  const dayRecords = cachedDayRecords ?? outsideDayRecords ?? NO_RECORDS
  const amounts = records.state === 'ready' ? monthDays.amounts : NO_AMOUNTS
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
        actions={
          records.state === 'failed' ? undefined : (
            <span ref={addRef} className="flex">
              <AddMenu label="기록 추가" triggerLabel="기록 추가" items={RECORD_ITEMS} onSelect={(kind) => setRecordWindow({ kind })} />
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
            prev: { label: isWeekly ? '이전 주' : '이전 달', disabled: period.isEarliest, onClick: () => movePeriod(-1) },
            next: { label: isWeekly ? '다음 주' : '다음 달', disabled: period.isLatest, onClick: () => movePeriod(1) },
            jumpForward: { label: isWeekly ? '이번 주로 이동' : '이번 달로 이동', disabled: period.isLatest, onClick: goToToday },
          },
        }}
        failed={records.state === 'failed' ? <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={records.retry} /> : undefined}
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
            earliestDateKey={period.earliestDateKey}
            onSelectDate={selectDate}
          />
        }
        day={
          dayLoading ? null : (
            <LedgerDayColumns
              label={formatDayLabel(selectedDateKey)}
              columns={dayColumnsOf(dayRecords)}
              rows={mergeDayRows(dayRecords)}
              totals={dayTotalsOf(dayRecords)}
              expandedKey={expandedKey}
              emptyHint={EMPTY_HINT}
              onToggle={(key) => setExpandedKey((current) => (current === key ? null : key))}
              onOpenRecord={(entry) => {
                if (canOpenOnWeb(entry)) setRecordWindow({ kind: 'edit', entry })
              }}
              canOpenRecord={canOpenOnWeb}
              onOpenEnhancedItem={setCorrectingItem}
            />
          )
        }
      />
      {records.state === 'failed' ? null : (
        <SpeedDial
          label="기록 추가"
          items={RECORD_ITEMS}
          watch={addRef}
          onSelect={(kind) => setRecordWindow({ kind })}
          // 같은 오른쪽 아래에 떠 있는 인벤토리 가방 단추가 ＋ 를 가리지 않게 위로 비킨다.
          onShownChange={useInventoryWindowStore.getState().setRaised}
        />
      )}
      {recordWindow === null || !canEnter ? null : (
        <CashbookModal
          kind={recordWindow.kind === 'edit' ? editingOf(recordWindow.entry).kind : recordWindow.kind}
          editing={recordWindow.kind === 'edit' ? editingOf(recordWindow.entry) : undefined}
          // 고치는 것이면 그 기록의 날짜로 연다. 고른 날이 아니다. 새 기록은 손으로 적는 기록의 가장 이른 날(기록 시작일) 앞에 열지 않는다.
          // 시작 주 목요일과 시작일 사이의 날은 보스 기록만 보이는 날이다.
          dateKey={
            recordWindow.kind === 'edit'
              ? recordDateKeyOf(recordWindow.entry)
              : selectedDateKey < period.entryFloorDateKey
                ? period.entryFloorDateKey
                : selectedDateKey
          }
          todayDateKey={todayDateKey}
          floorDateKey={period.entryFloorDateKey}
          characters={characters}
          accounts={accounts}
          lastPointRate={lastPointRate}
          lastHunts={lastHunts}
          typedMesoRates={typedMesoRates}
          lastBossIncomeTransfers={lastBossIncomeTransfers}
          lastEpicDungeonRewards={lastEpicDungeonRewards}
          loadMesoRate={loadMesoRate}
          loadFragmentStorage={loadFragmentStorage}
          loadHuntCoreStorage={loadHuntCoreStorage}
          loadHuntFragmentFloor={loadHuntFragmentFloor}
          loadHuntCoreFloors={loadHuntCoreFloors}
          loadStoreOwnerOf={loadHexaOwnerOf}
          loadWeekCrystalMeso={loadWeekCrystal}
          loadRememberedLevels={loadRememberedLevels}
          loadHexaStorages={loadHexaStorages}
          hexaStorageChecks={hexaStorageChecks}
          onSave={recordWindow.kind === 'edit' ? (draft: IncomeDraft) => saveRecordEdit(recordWindow.entry, draft) : saveIncome}
          onSaveMany={saveIncomeRecords}
          onSaveSpend={recordWindow.kind === 'edit' ? (draft: SpendDraft) => saveRecordEdit(recordWindow.entry, draft) : saveSpend}
          onDelete={recordWindow.kind === 'edit' ? () => removeManualRecord(recordWindow.entry) : undefined}
          // 저장하는 동안 닫고 다른 창을 열었으면, 끝난 저장이 새 창을 닫지 않는다.
          onClose={() => setRecordWindow((current) => (current === recordWindow ? null : current))}
        />
      )}
      {priceDrop === null ? null : <DropPriceEntryModal drop={priceDrop.drop} characterName={priceDrop.characterName} onClose={() => setPriceDrop(null)} />}
      {correctingItem === null ? null : (
        <EnhancementCorrectionModal item={correctingItem} dateKey={selectedDateKey} onClose={() => setCorrectingItem(null)} />
      )}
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
