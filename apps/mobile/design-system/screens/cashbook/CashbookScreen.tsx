/**
 * 가계부의 브라우저 판. 머리의 거래 내역 버튼과 주간 · 월간 세그먼트, 기간 이동, 기간 합계, 달력 격자, 고른 날의 합계와 기록 줄, 떠 있는 ＋
 * 을 그린 멈춘 장면이다
 *
 * 앱은 칸 금액과 그날 기록을 기기 DB 의 달 읽기에서 받는다. 브라우저 판은 그 값을 장면 값(`CashbookScene`)으로 받는다. 기간 · 격자 · 합계 ·
 * 줄 글자를 세는 것은 앱과 같은 core 함수다
 */
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { dayColumnsOf, dayRowFacts, enhancedItemFactsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { mergeDayRows, mergedRowKeyOf, type DayRow, type MergedDayRow } from '@maple-routine/core/features/cashbook/merged-rows'
import { startWeekFloorDateKey, startWeekFloorMonthKey, startWeekFloorWeekKey } from '@maple-routine/core/features/cashbook/range'
import {
  dayTotalsOf,
  recordMesoOf,
  recordTileOf,
  rowKeyOf,
  type DayRecord,
  type DefeatedBoss,
  type EnhancedItem,
  type ManualDayRecord,
  type RecordCard,
  type SoldItem,
} from '@maple-routine/core/features/cashbook/records'
import { enhancedItemIconOf, recordIconOf } from '@maple-routine/core/features/cashbook/row-icon'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { SETTLEMENT_BANNER_DETAIL_LEDGER } from '@maple-routine/core/features/settlement/banner-text'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatBossProfitPeriodLabel, isLatestPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import {
  WEEKDAY_LABELS_RESET,
  buildCalendarMonth,
  buildResetWeek,
  formatDayLabel,
  getCurrentMonthKey,
  monthIncomeMax,
  monthKeyOf,
  periodTotals,
  resetWeekStartOf,
  type CalendarAmounts,
  type CalendarWeek,
} from '@maple-routine/core/lib/calendar'
import { formatMesoCompact, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { PORTRAIT_SHADOW, boxShadowOf } from '@maple-routine/core/lib/shadow'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { FAB_SPACE_PX } from '../../../src/lib/fab-metrics'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import { useDesignLayout } from '../../device'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Button } from '../../parts/atoms/Button'
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ProfitIcon,
  ShoppingCartIcon,
  StickyNoteIcon,
} from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BossPortrait } from '../../parts/molecules/BossPortrait'
import { CalendarGrid } from '../../parts/molecules/CalendarGrid'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { SpeedDial } from '../../parts/organisms/SpeedDial'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { useThemeAppearance } from '../../theme'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { SettlementBanner } from '../SettlementBanner'

/** 가계부 장면 하나의 값. 앱이 기기 DB 에서 읽는 것을 장면이 준다 */
export interface CashbookScene {
  /** 보는 달의 기록을 받지 못한 장면. 합계 · 달력 · 목록 대신 실패를 보이고 ＋ 가 없다 */
  readonly failed?: boolean
  readonly tab: 'weekly' | 'monthly'
  /** 고른 날. 보는 주 · 달도 이 날이 든 주 · 달이다 */
  readonly selectedDateKey: string
  /** 날마다 수입 · 지출. 고른 날의 값은 그날 기록을 접은 값이어야 칸과 그날 합계가 같다 */
  readonly amounts: CalendarAmounts
  /** 고른 날의 기록. `null` 이면 아직 읽는 중이다 */
  readonly dayRecords: readonly DayRecord[] | null
  /** 펼친 줄의 신원(`rowKeyOf` · `mergedRowKeyOf`). 앱처럼 한 번에 하나다 */
  readonly expandedRowKey: string | null
  /** ＋ 를 눌러 수입 · 지출 고르개를 편 장면 */
  readonly dialOpen?: boolean
  /** 기록 시작일. 앱은 기록 시작일 스토어의 값이다. 없으면 18개월 하한까지 보인다 */
  readonly startDateKey?: string
}

const PERIOD_TABS = ['weekly', 'monthly'] as const
const PERIOD_TAB_LABELS: Record<(typeof PERIOD_TABS)[number], string> = { weekly: '주간', monthly: '월간' }

function noop(): void {}

/** 기간 합계의 재료 한 줄. 금액 칸이 고정 폭이라 자릿수가 달라도 라벨이 밀리지 않는다 */
function SourceRow(props: { testID: string; label: string; sign: '+' | '−'; amount: number; tone: string }): React.JSX.Element {
  return (
    <View className="flex-row items-baseline gap-1.5">
      <Text className="text-11 text-text-muted">{props.label}</Text>
      <Text testID={props.testID} numberOfLines={1} className={`w-16 text-right text-xs font-semibold ${props.tone}`} style={TABULAR_NUMS}>
        {formatMesoSigned(props.amount, props.sign)}
      </Text>
    </View>
  )
}

/** 보고 있는 기간의 합계. 순수익이 헤드라인이고 수입 · 지출이 각주다 */
export function PeriodSummary(props: { incomeMeso: number; expenseMeso: number }): React.JSX.Element {
  const net = props.incomeMeso - props.expenseMeso
  return (
    <View testID="cashbook-period-summary" className="flex-row items-end justify-between gap-3 rounded-xl bg-surface px-3.5 py-3">
      <View className="shrink">
        <Text className="text-11 font-bold tracking-wide text-text-muted">순수익</Text>
        <Text
          testID="cashbook-summary-net"
          numberOfLines={1}
          className={`mt-1 text-2xl font-bold ${net > 0 ? 'text-rise-ink' : net < 0 ? 'text-fall-ink' : 'text-text'}`}
          style={TABULAR_NUMS}
        >
          {net > 0 ? '+' : net < 0 ? '−' : ''}
          {formatMesoCompact(Math.abs(net))} <Text className="text-xs font-normal text-text-muted">메소</Text>
        </Text>
      </View>
      <View testID="cashbook-summary-sources" className="shrink-0 items-end gap-1">
        <SourceRow testID="cashbook-summary-income" label="수입" sign="+" amount={props.incomeMeso} tone="text-rise-ink" />
        <SourceRow testID="cashbook-summary-expense" label="지출" sign="−" amount={props.expenseMeso} tone="text-fall-ink" />
      </View>
    </View>
  )
}

/** 초상 한 변 · 칸 폭 · 칸 사이. 여섯 칸이 가장 좁은 줄 카드 안에 들어가는 값이다 */
const BOSS_PORTRAIT_PX = 40
const BOSS_SLOT_PX = 44
const BOSS_SLOT_GAP_PX = 6
const BOSSES_PER_ROW = 6

function chunkBosses(bosses: readonly DefeatedBoss[]): DefeatedBoss[][] {
  const rows: DefeatedBoss[][] = []
  for (let index = 0; index < bosses.length; index += BOSSES_PER_ROW) rows.push(bosses.slice(index, index + BOSSES_PER_ROW))
  return rows
}

/** 펼친 결정석 줄의 타일 판. 그날 잡은 보스를 초상과 난이도 배지로 한 줄에 여섯씩 편다 */
function DefeatedBossTiles(props: { rowKey: string; bosses: readonly DefeatedBoss[] }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const shadow = boxShadowOf(definition.shadowColor, PORTRAIT_SHADOW)
  return (
    <View testID={`cashbook-row-bosses-${props.rowKey}`} className="mx-2.5 mb-2.5 gap-y-2.5 rounded-[10px] bg-card-inset pb-2.5 pt-3">
      {chunkBosses(props.bosses).map((row) => (
        <View key={`${row[0].bossKey}|${row[0].difficulty}`} className="flex-row justify-center" style={{ gap: BOSS_SLOT_GAP_PX }}>
          {row.map((boss) => (
            <View key={`${boss.bossKey}|${boss.difficulty}`} className="items-center" style={{ width: BOSS_SLOT_PX }}>
              <View className="items-center gap-1">
                <View style={{ borderRadius: BOSS_PORTRAIT_PX / 2, boxShadow: shadow }}>
                  <BossPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={`${DIFFICULTY_NAME[boss.difficulty]} ${boss.bossName}`} size={BOSS_PORTRAIT_PX} />
                </View>
                {/* 배지 줄은 칸 사이까지 쓴다. 칸 폭에 가두면 `익스트림` 이 두 줄로 꺾인다 */}
                <View className="items-center" style={{ width: BOSS_SLOT_PX + BOSS_SLOT_GAP_PX, marginLeft: -BOSS_SLOT_GAP_PX / 2, marginRight: -BOSS_SLOT_GAP_PX / 2 }}>
                  <Badge variant={boss.difficulty} size="xs">
                    {DIFFICULTY_NAME[boss.difficulty]}
                  </Badge>
                </View>
              </View>
            </View>
          ))}
          {Array.from({ length: BOSSES_PER_ROW - row.length }, (_, index) => (
            <View key={`empty-${index}`} style={{ width: BOSS_SLOT_PX }} />
          ))}
        </View>
      ))}
    </View>
  )
}

/** 줄 판의 그림 하나. 못 찾은 그림은 자리 없이 빠진다 */
function RowImage(props: { source: ImageAssetRef | null; className: string }): React.JSX.Element | null {
  if (props.source === null) return null
  return <img src={imageUri(props.source)} alt="" className={`${props.className} shrink-0`} style={{ objectFit: 'contain' }} />
}

/** 펼친 강화 줄. 그날 만진 장비가 큰 금액부터 서고 장비마다 누르는 칸 하나다. 보정한 칸은 금액 아래에 앱이 매긴 금액을 취소선으로 둔다 */
function EnhancedItemRows(props: { rowKey: string; items: readonly EnhancedItem[] }): React.JSX.Element {
  return (
    <View testID={`cashbook-row-items-${props.rowKey}`} className="mx-2.5 mb-2.5 gap-y-1.5">
      {props.items.map((item) => {
        const itemId = item.itemKey ?? item.targetItem
        const facts = enhancedItemFactsOf(item)
        return (
          <Pressable
            key={itemId}
            role="button"
            aria-label={facts.label}
            onPress={noop}
            className="min-h-[49px] flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-2.5 py-2"
          >
            <RowImage source={enhancedItemIconOf(item)} className="h-6 w-6" />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-xs font-semibold text-text">
                {item.targetItem}
              </Text>
              <View className="flex-row gap-2">
                {facts.stars !== null && (
                  <Text numberOfLines={1} className="text-11 text-text-muted" style={TABULAR_NUMS}>
                    {facts.stars}
                  </Text>
                )}
                <Text numberOfLines={1} className="text-11 text-text-disabled" style={TABULAR_NUMS}>
                  {facts.count}
                </Text>
              </View>
            </View>
            <View className="shrink-0 items-end">
              <Text className="text-xs font-semibold text-fall-ink" style={TABULAR_NUMS}>
                {formatMesoSigned(item.costMeso, '−')}
              </Text>
              {item.corrected && (
                <Text className="text-11 text-text-disabled line-through" style={TABULAR_NUMS}>
                  {formatMesoSigned(item.apiCostMeso, '−')}
                </Text>
              )}
            </View>
            <View className="shrink-0">
              <ChevronRightIcon className="h-4 w-4 text-text-disabled" strokeWidth={2} aria-hidden />
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

/** 펼친 판매 줄의 판. 한 줄에 그림 · 이름 · 분배 후 판매 금액이다 */
function SoldItemRows(props: { rowKey: string; items: readonly SoldItem[] }): React.JSX.Element {
  return (
    <View testID={`cashbook-row-items-${props.rowKey}`} className="mx-2.5 mb-2.5 gap-y-1.5 rounded-[10px] bg-card-inset px-2.5 py-2.5">
      {props.items.map((item, index) => (
        <View key={index} className="flex-row items-center gap-2">
          <RowImage source={dropItemIconOf(item.itemKey)} className="h-5 w-5" />
          <Text numberOfLines={1} className="shrink text-11 text-text-muted">
            {item.itemName}
          </Text>
          <Text className="ml-auto shrink-0 text-xs font-semibold text-rise-ink" style={TABULAR_NUMS}>
            {formatMesoSigned(item.payoutMeso, '+')}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** 고른 날 합계 카드의 반쪽. 색 점 · 이름 · 금액이 한 줄이다 */
function DayTotalHalf(props: { label: string; sign: '+' | '−'; amount: number; tone: 'rise' | 'fall' }): React.JSX.Element {
  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
      <View className={`h-2 w-2 rounded-full ${props.tone === 'rise' ? 'bg-rise-ink' : 'bg-fall-ink'}`} />
      <Text className="text-xs text-text-muted">{props.label}</Text>
      <Text numberOfLines={1} className={`ml-auto shrink text-sm font-semibold ${props.tone === 'rise' ? 'text-rise-ink' : 'text-fall-ink'}`} style={TABULAR_NUMS}>
        {formatMesoSigned(props.amount, props.sign)}
      </Text>
    </View>
  )
}

/** 고른 날의 수입 · 지출 합계 카드 */
export function DayTotal(props: { incomeMeso: number; expenseMeso: number }): React.JSX.Element {
  return (
    <View className="mb-1 flex-row gap-3 rounded-[14px] bg-surface px-3.5 py-3">
      <DayTotalHalf label="수입" sign="+" amount={props.incomeMeso} tone="rise" />
      <DayTotalHalf label="지출" sign="−" amount={props.expenseMeso} tone="fall" />
    </View>
  )
}

/** 태블릿의 그날 목록 한 열. 그 열의 합계가 머리이고, 줄이 없는 날에도 머리는 남는다 */
function DayColumn(props: { total: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return (
    <View className="min-w-0 flex-1 gap-1.5">
      <View className="mb-1 flex-row rounded-[14px] bg-surface px-3.5 py-3">{props.total}</View>
      {props.children}
    </View>
  )
}

/** 메모가 있는 기록의 제목 뒤 아이콘 */
function MemoMark(): React.JSX.Element {
  return (
    <View className="shrink-0">
      <StickyNoteIcon className="h-[11px] w-[11px] text-text-muted" strokeWidth={2} aria-hidden />
    </View>
  )
}

/** 줄 카드의 머리 한 줄(표식 · 두 줄 · 금액 · 화살촉). 기록 줄과 합친 줄이 함께 쓰는 부품 */
function RowHeader(props: {
  rowKey: string
  card: RecordCard
  amountText: string
  income: boolean
  rowIcon: ImageAssetRef | null
  Chevron: typeof ChevronRightIcon
  memo: boolean
}): React.JSX.Element {
  const { card, income, rowIcon, Chevron } = props
  const Icon = income ? ProfitIcon : ShoppingCartIcon
  return (
    <Pressable role="button" testID={`cashbook-row-${props.rowKey}`} onPress={noop} className="flex-row items-center gap-2.5 py-3 pl-3 pr-2.5">
      {/* 바탕은 아이콘일 때만 칠한다. 게임 그림 뒤에 원을 깔면 두 그림이 겹쳐 보인다 */}
      <View className={`h-7 w-7 items-center justify-center rounded-full ${rowIcon !== null ? '' : income ? 'bg-rise-tint' : 'bg-fall-tint'}`}>
        {rowIcon === null ? (
          <Icon className={`h-4 w-4 ${income ? 'text-rise-ink' : 'text-fall-ink'}`} strokeWidth={2} aria-hidden />
        ) : (
          <RowImage source={rowIcon} className="h-6 w-6" />
        )}
      </View>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="shrink text-xs font-semibold text-text">
            {card.title}
          </Text>
          {props.memo && <MemoMark />}
        </View>
        {card.detail !== null && (
          <Text numberOfLines={1} className="text-11 text-text-muted" style={TABULAR_NUMS}>
            {card.detail}
          </Text>
        )}
      </View>
      <Text className={`shrink-0 text-xs font-semibold ${income ? 'text-rise-ink' : 'text-fall-ink'}`} style={TABULAR_NUMS}>
        {props.amountText}
      </Text>
      <View className="shrink-0">
        <Chevron className="h-4 w-4 text-text-disabled" strokeWidth={2} aria-hidden />
      </View>
    </Pressable>
  )
}

/** 그날 기록 한 줄. 결정석 · 강화 · 판매 줄은 그 자리에서 펴고, 손입력 줄은 시트로 간다 */
export function DayRecordRow(props: { entry: DayRecord; expanded: boolean }): React.JSX.Element {
  const { entry } = props
  const facts = dayRowFacts(entry)
  const rowKey = facts.key
  const isOpen = props.expanded && facts.expandable
  return (
    <View testID={`cashbook-row-card-${rowKey}`} className="rounded-[14px] bg-surface">
      <RowHeader
        rowKey={rowKey}
        card={facts.card}
        amountText={facts.amountText}
        income={facts.income}
        rowIcon={facts.icon}
        Chevron={!facts.expandable ? ChevronRightIcon : isOpen ? ChevronUpIcon : ChevronDownIcon}
        memo={facts.memo}
      />
      {isOpen && entry.kind === 'bossCrystal' && <DefeatedBossTiles rowKey={rowKey} bosses={entry.bosses} />}
      {isOpen && entry.kind === 'enhancement' && <EnhancedItemRows rowKey={rowKey} items={entry.items} />}
      {isOpen && entry.kind === 'dropSale' && <SoldItemRows rowKey={rowKey} items={entry.items} />}
    </View>
  )
}

/** 같은 주인 · 같은 분류의 손입력 기록을 합친 줄. 펴면 기록마다 칸이 선다 */
export function MergedRecordRow(props: { row: MergedDayRow; expanded: boolean }): React.JSX.Element {
  const facts = dayRowFacts(props.row)
  return (
    <View testID={`cashbook-row-card-${facts.key}`} className="rounded-[14px] bg-surface">
      <RowHeader
        rowKey={facts.key}
        card={facts.card}
        amountText={facts.amountText}
        income={facts.income}
        rowIcon={facts.icon}
        Chevron={props.expanded ? ChevronUpIcon : ChevronDownIcon}
        memo={false}
      />
      {props.expanded && (
        <View className="mx-2.5 mb-2.5 gap-y-1.5">
          {props.row.records.map((entry) => (
            <MergedRecordTile key={entry.record.id} entry={entry} />
          ))}
        </View>
      )}
    </View>
  )
}

/** 펼친 합친 줄의 기록 칸 하나. 최소 높이 49 는 두 줄 칸의 높이라 둘째 줄이 없는 칸도 높이가 같다 */
function MergedRecordTile(props: { entry: ManualDayRecord }): React.JSX.Element {
  const { record } = props.entry
  const income = props.entry.kind === 'income'
  const tile = recordTileOf(props.entry)
  return (
    <Pressable role="button" onPress={noop} className="min-h-[49px] flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-2.5 py-2">
      <RowImage source={recordIconOf(props.entry)} className="h-6 w-6" />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="shrink text-xs font-semibold text-text">
            {tile.title}
          </Text>
          {record.memo !== undefined && <MemoMark />}
        </View>
        {tile.detail !== null && (
          <Text numberOfLines={1} className="text-11 text-text-muted" style={TABULAR_NUMS}>
            {tile.detail}
          </Text>
        )}
      </View>
      <Text className={`shrink-0 text-xs font-semibold ${income ? 'text-rise-ink' : 'text-fall-ink'}`} style={TABULAR_NUMS}>
        {formatMesoSigned(recordMesoOf(props.entry), income ? '+' : '−')}
      </Text>
      <View className="shrink-0">
        <ChevronRightIcon className="h-4 w-4 text-text-disabled" strokeWidth={2} aria-hidden />
      </View>
    </Pressable>
  )
}

/** 보이는 가장 이른 날 앞의 칸을 앞뒤 달 칸처럼 접은 격자. 앱의 `useCashbookPeriod` 와 같다 */
function beforeStartOutOfPeriod(weeks: readonly CalendarWeek[], earliestDateKey: string | null): CalendarWeek[] {
  if (earliestDateKey === null) return [...weeks]
  return weeks.map((week) => week.map((day) => (day.dateKey < earliestDateKey ? { ...day, inPeriod: false } : day)))
}

/** 고른 날이 든 기간. 앱의 `useCashbookPeriod` 가 고른 날을 옮길 때 서는 값과 같다 */
function periodOf(scene: CashbookScene, now: Date) {
  const isWeekly = scene.tab === 'weekly'
  const todayDateKey = getCurrentKstDateKey(now)
  const todayMonthKey = getCurrentMonthKey(now)
  const startDateKey = scene.startDateKey ?? null
  const earliestDateKey = startDateKey === null ? null : startWeekFloorDateKey(todayDateKey, startDateKey)
  const weekStartKey = resetWeekStartOf(scene.selectedDateKey)
  const monthKey = monthKeyOf(scene.selectedDateKey)
  const monthWeeks = beforeStartOutOfPeriod(buildCalendarMonth(monthKey), earliestDateKey)
  return {
    isWeekly,
    todayDateKey,
    earliestDateKey,
    weeks: isWeekly ? beforeStartOutOfPeriod([buildResetWeek(weekStartKey)], earliestDateKey) : monthWeeks,
    heatWeeks: isWeekly ? beforeStartOutOfPeriod(buildCalendarMonth(monthKeyOf(weekStartKey)), earliestDateKey) : monthWeeks,
    label: isWeekly ? formatBossProfitPeriodLabel('weekly', weekStartKey, now) : formatBossProfitPeriodLabel('monthly', monthKey, now),
    year: isWeekly && weekStartKey.slice(0, 4) !== todayDateKey.slice(0, 4) ? weekStartKey.slice(0, 4) : null,
    isLatest: isLatestPeriod(isWeekly ? 'weekly' : 'monthly', isWeekly ? weekStartKey : monthKey, now),
    isEarliest: isWeekly
      ? weekStartKey <= startWeekFloorWeekKey(todayMonthKey, startDateKey)
      : monthKey <= startWeekFloorMonthKey(todayMonthKey, startDateKey),
  }
}

export function CashbookScreen(props: { readonly scene: CashbookScene; readonly fetchedAt: string | null }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('cashbook')
  const now = new Date(useSceneNow())
  const period = periodOf(scene, now)
  const { isWeekly } = period
  const periodSums = periodTotals(period.weeks, scene.amounts)
  const dayRecords = scene.dayRecords ?? []
  const selectedTotals = dayTotalsOf(dayRecords)
  const tablet = isTabletLayout(useDesignLayout())
  const dayColumns = dayColumnsOf(dayRecords)
  const dayRow = (row: DayRow) =>
    row.kind === 'merged' ? (
      <MergedRecordRow key={mergedRowKeyOf(row)} row={row} expanded={scene.expandedRowKey === mergedRowKeyOf(row)} />
    ) : (
      <DayRecordRow key={rowKeyOf(row)} entry={row} expanded={scene.expandedRowKey === rowKeyOf(row)} />
    )

  return (
    <View testID="screen-Cashbook" className="flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={props.fetchedAt}
              trailing={
                <View className="flex-row items-center gap-1">
                  <Button variant="text" size="sm" testID="cashbook-trade-history" onPress={noop}>
                    거래 내역
                  </Button>
                  <Segment size="lg" className="self-start" options={PERIOD_TABS} selected={scene.tab} onSelect={noop} labelOf={(value) => PERIOD_TAB_LABELS[value]} />
                </View>
              }
            >
              <Text className="text-lg font-bold text-text">가계부</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <SettlementBanner testID="cashbook-settlement-banner" detail={SETTLEMENT_BANNER_DETAIL_LEDGER} />
        <NexonMaintenanceBanner testID="cashbook-maintenance-banner" />
        <View testID="cashbook-content" className="gap-4 px-4" style={{ paddingBottom: FAB_SPACE_PX }}>
          <PeriodStepper
            testID="cashbook-period-nav"
            primary={period.label.primary}
            secondary={period.label.secondary}
            year={period.year}
            prev={{ label: isWeekly ? '이전 주' : '이전 달', disabled: period.isEarliest, onPress: noop }}
            next={{ label: isWeekly ? '다음 주' : '다음 달', disabled: period.isLatest, onPress: noop }}
            jumpForward={{ label: isWeekly ? '이번 주로 이동' : '이번 달로 이동', disabled: period.isLatest, onPress: noop }}
          />
          {scene.failed === true ? (
            <ErrorState title="이 기간을 불러오지 못했습니다" description="네트워크 상태를 확인해주세요" action={{ label: '다시 시도', onClick: noop }} />
          ) : (
            <>
              <PeriodSummary incomeMeso={periodSums.incomeMeso} expenseMeso={periodSums.expenseMeso} />
              <CalendarGrid
                weeks={period.weeks}
                selectedDateKey={scene.selectedDateKey}
                todayDateKey={period.todayDateKey}
                amounts={scene.amounts}
                weekdayLabels={isWeekly ? WEEKDAY_LABELS_RESET : undefined}
                incomeMax={monthIncomeMax(period.heatWeeks, scene.amounts)}
                earliestDateKey={period.earliestDateKey}
                onSelectDate={noop}
              />
              <View className="gap-2">
                <Text testID="cashbook-selected-day" className="px-1 text-sm font-bold text-text">
                  {formatDayLabel(scene.selectedDateKey)}
                </Text>
                {scene.dayRecords === null ? null : dayRecords.length === 0 ? (
                  <View testID="cashbook-empty">
                    <EmptyState icon={CalendarIcon} title="아직 기록이 없어요" description="아래 ＋ 를 눌러 수입·지출을 적어 보세요." />
                  </View>
                ) : tablet ? (
                  <View testID="cashbook-day-total" className="flex-row items-start gap-2.5">
                    <DayColumn total={<DayTotalHalf label="수입" sign="+" amount={selectedTotals.incomeMeso} tone="rise" />}>
                      {dayColumns.income.rows.map(dayRow)}
                    </DayColumn>
                    <DayColumn total={<DayTotalHalf label="지출" sign="−" amount={selectedTotals.expenseMeso} tone="fall" />}>
                      {dayColumns.spend.rows.map(dayRow)}
                    </DayColumn>
                  </View>
                ) : (
                  <View testID="cashbook-day-total" className="gap-1.5">
                    <DayTotal incomeMeso={selectedTotals.incomeMeso} expenseMeso={selectedTotals.expenseMeso} />
                    <View className="gap-1.5">{mergeDayRows(dayRecords).map(dayRow)}</View>
                  </View>
                )}
              </View>
            </>
          )}
        </View>
      </ScreenScroll>

      {/* 수입이 위 · 지출이 아래다. 잦은 지출이 ＋ 에 더 가깝다 */}
      {scene.failed !== true && (
        <SpeedDial
          label="기록 추가"
          tutorialAnchor="cashbook-add"
          initialOpen={scene.dialOpen}
          actions={[
            { key: 'income', label: '수입', description: '사냥 · 아이템 판매 등을 기록', accessibilityLabel: '수입 추가', Icon: ProfitIcon, onSelect: noop },
            { key: 'expense', label: '지출', description: '컨텐츠 · 아이템 구매 등을 기록', accessibilityLabel: '지출 추가', Icon: ShoppingCartIcon, onSelect: noop },
          ]}
        />
      )}
    </View>
  )
}
