/**
 * 가계부 화면. 수익·지출 그룹의 둘째 하위 탭.
 *
 * 담기는 것이 넷이고 그중 둘만 여기서 고친다.
 *
 * | 무엇 | 어디서 | 여기서 고치나 |
 * |---|---|---|
 * | 지출 | `spend_records` | 예 |
 * | 손입력 수익 | `income_records` | 예 |
 * | 보스 결정석 | `boss_profit_records` | 아니오. 그 자리에서 펼쳐진다 |
 * | 아이템 판매 | `boss_drop_records` | 아니오. 보스 수익 탭으로 간다 |
 *
 * 자동으로 흘러든 둘을 여기서 못 고치는 것은 원천이 저쪽이라서다. 두 곳에서 고치면 어느 쪽이
 * 참인지 사라진다. 시트 상태의 타입(`ManualDayRecord`)이 그것을 컴파일 단계에서 막는다.
 *
 * 축이 둘이다. 월간은 달력 월이고 주가 일요일에 시작하며, 주간은 **게임의 주**라 목요일에 시작해
 * 보스 수익 탭과 같은 주가 된다. 보는 기간 · 고른 날과 그 이동 규칙은 웹 페이지와 함께 쓰는 `useCashbookPeriod` 가 든다.
 *
 * @see docs/features/cashbook.md 정책
 */

import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { Image, Pressable, View } from 'react-native'
import { useRoute, type RouteProp } from '@react-navigation/native'

import {
  Badge,
  Button,
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ProfitIcon,
  ShoppingCartIcon,
  StickyNoteIcon,
  Text,
} from '../../components/atoms'
import { CalendarGrid } from '../../components/molecules/CalendarGrid/CalendarGrid'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { BossPortrait } from '../../components/molecules/BossPortrait/BossPortrait'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { ErrorState } from '../../components/molecules/ErrorState/ErrorState'
import { PeriodStepper } from '../../components/molecules/PeriodStepper/PeriodStepper'
import { Segment } from '../../components/molecules/Segment/Segment'
import { SpeedDial } from '../../components/organisms/SpeedDial/SpeedDial'
import { FAB_SPACE_PX } from '../../lib/fab-metrics'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { AMOUNT_COLUMN_MAX_SCALE } from '@maple-routine/core/lib/text-size'
import { PORTRAIT_SHADOW, boxShadowOf } from '@maple-routine/core/lib/shadow'
import { useThemeAppearance } from '../../theme/context'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { tapFeedback } from '@maple-routine/core/native/haptics'
import { useRunAfterTransition } from '../../hooks/useRunAfterTransition'
import { openDropPriceCardOf } from './open-drop-price-card'
import type { IncomeCategoryKey } from '@maple-routine/core/lib/cashbook/categories'
import type { TabParamList } from '../../navigation/routes'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { WEEKDAY_LABELS_RESET, formatDayLabel, monthIncomeMax, monthKeyOf, periodTotals, type CalendarAmounts } from '@maple-routine/core/lib/calendar'
import { apiWindowRange, monthWindow } from '@maple-routine/core/features/cashbook/range'
import { enhancedItemIconOf, recordIconOf } from '@maple-routine/core/features/cashbook/row-icon'
import { loadSheetAccounts, type SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import { removeManualRecord, saveIncomeRecord, saveIncomeRecords, saveRecordEdit, saveSpendRecord } from '@maple-routine/core/features/cashbook/record-actions'
import { formatMesoCompact, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import {
  dayTotalsOf,
  loadLastPointRate,
  loadLastHunts,
  nextLastHunts,
  loadTypedMesoRates,
  nextTypedMesoRates,
  loadLastBossIncomeTransfers,
  loadLastEpicDungeonRewards,
  nextLastBossIncomeTransfers,
  nextLastEpicDungeonRewards,
  loadFragmentStorage,
  loadHuntCoreFloors,
  loadHuntCoreStorage,
  loadHuntFragmentFloor,
  loadHexaStorageChecks,
  loadHexaStorages,
  loadHexaOwnerOf,
  loadTrackedCharacters,
  exchangeSpendViewOf,
  isManualRecord,
  recordMesoOf,
  recordTileOf,
  rowKeyOf,
  type DayRecord,
  type DefeatedBoss,
  type EnhancedItem,
  type ManualDayRecord,
  type RecordCard,
  type IncomeSheetState,
  type SoldItem,
  type SpendSheetState,
} from '@maple-routine/core/features/cashbook/records'
import { loadWeekCrystalMeso } from '@maple-routine/core/features/cashbook/week-crystal'
import { mergeDayRows, mergedRowKeyOf, type DayRow, type MergedDayRow } from '@maple-routine/core/features/cashbook/merged-rows'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { HexaStorageChecks } from '@maple-routine/core/storage/hexa-storage-checks'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import type { TypedMesoRates } from '@maple-routine/core/storage/typed-meso-rates'
import type { LastBossIncomeTransfers } from '@maple-routine/core/storage/last-boss-income-transfers'
import type { LastEpicDungeonRewards } from '@maple-routine/core/storage/last-epic-dungeon-rewards'
import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import { useMonthDays } from '@maple-routine/core/features/cashbook/use-month-days'
import { dayColumnsOf, dayRowFacts, enhancedItemFactsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { useCashbookPeriod, type CashbookPeriod } from '@maple-routine/core/features/cashbook/use-cashbook-period'
import { loadMesoRate } from '@maple-routine/core/features/cashbook/meso-rate'
import { loadRememberedLevels } from '@maple-routine/core/features/cashbook/remembered-levels'
// 보스 수익 탭의 행이 초상을 찾는 그 함수다. 같은 보스가 두 화면에서 다른 그림이면 안 된다.
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import { useLedgerRecords } from '@maple-routine/core/features/ledger/useLedgerRecords'
import { useRecordGroupReceived } from '@maple-routine/core/features/server-sync/scope'
import { weeksOfMonth } from '@maple-routine/core/lib/record-scope'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { SETTLEMENT_BANNER_DETAIL_LEDGER } from '@maple-routine/core/features/settlement/banner-text'
import { SettlementBanner } from '../SettlementBanner'
import { IncomeSheet, type IncomeDraft } from './IncomeSheet'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { SpendSheet, type SpendDraft } from './SpendSheet'
import { EnhancementCorrectionSheet } from './EnhancementCorrectionSheet'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'

const NO_RECORDS: readonly DayRecord[] = []
const NO_AMOUNTS: CalendarAmounts = {}

/** 주간 · 월간. 보스 수익 탭과 같은 부품이다. 고른 값은 기억하지 않는다. 그쪽도 화면 상태다. */
const PERIOD_TABS = ['weekly', 'monthly'] as const
const PERIOD_TAB_LABELS: Record<(typeof PERIOD_TABS)[number], string> = {
  weekly: '주간',
  monthly: '월간',
}

/**
 * 재료 한 줄(수입 · 지출). 답 옆에 각주처럼 쌓인다.
 *
 * **금액 칸이 고정 폭이다.** 오른쪽 정렬만으로는 금액의 오른쪽 끝만 한 x 에 서고, 자릿수가
 * 달라지면 줄의 왼쪽 끝(라벨)이 밀린다. 값이 들어올 때마다 두 줄이 흔들렸다(사용자 보고).
 *
 * `w-16`(64px)은 `−12,345억`(9글자, 약 60px)까지 든다. `formatMesoCompact` 가 유효숫자 넷으로
 * 자르므로 그보다 길어지려면 수십조 메소여야 한다.
 *
 * 부호를 값에서 뽑지 않고 받는다. `formatMesoCompact` 는 음수에 ASCII `-` 를 붙이는데 답은
 * `−`(U+2212)를 쓰므로, 함수에 맡기면 한 카드에 두 종류의 빼기 기호가 선다.
 */
function SourceRow(props: {
  testID: string
  label: string
  sign: '+' | '−'
  amount: number
  tone: string
}): React.JSX.Element {
  return (
    <View className="flex-row items-baseline gap-1.5">
      <Text className="text-11 text-text-muted">{props.label}</Text>
      <Text
        testID={props.testID}
        numberOfLines={1}
        className={`w-16 text-right text-xs font-semibold ${props.tone}`}
        style={TABULAR_NUMS}
        maxScale={AMOUNT_COLUMN_MAX_SCALE}
      >
        {formatMesoSigned(props.amount, props.sign)}
      </Text>
    </View>
  )
}

/**
 * 보고 있는 기간의 합계. 범위 이동 아래, 격자 위다.
 *
 * 값은 화면이 `periodTotals` 로 낸다. 격자에 넘긴 그 `weeks`·`amounts` 라 칸에 적힌 것을 다
 * 더한 값이 곧 이 숫자다. 따로 읽으면 둘이 서로 다른 순간을 갖는다.
 *
 * 답이 헤드라인, 재료가 각주다.
 *
 * ```
 * ┌────────────────────────────────────┐
 * │ 순수익                수입 +8,500만 │
 * │ +5,700만              지출 −2,800만 │
 * └────────────────────────────────────┘
 * ```
 *
 * 셋을 한 표 안에서 줄 세우면 답이 셋 중 큰 하나로만 갈린다. 답과 재료를 서로 다른 종류로
 * 두면 표가 아니라 위계가 관계를 말한다.
 *
 * 바닥을 `items-end` 로 맞춘다. 큰 숫자의 밑선과 지출 줄의 밑선이 같은 x 에 서야 두 덩이가
 * 한 카드에 앉은 것으로 읽힌다.
 *
 * 막대는 안 그린다. 얼마인가 를 묻던 화면에 어느 비율인가 를 더하는 일이라, 더할지는 따로 정한다.
 *
 * 라벨은 `순수익` 이다. 바로 위 줄이 기간을 이미 말하고 있어 한 화면에서 같은 말이 두 번 선다.
 *
 * 단위는 큰 숫자에만 붙인다. 셋이 같은 단위이므로 헤드라인이 한 번 말하면 카드 전체가 그 축이다.
 *
 * 부호와 색은 칸의 두 줄과 같은 어법이다. `+`·`rise-ink` 와 `−`·`fall-ink`. 재료는 크기로
 * 약해질 뿐 색은 안 걷는다. 순수익만 부호를 따라 갈린다. 셋을 늘 같은 색으로 칠하면
 * 이번 달은 적자다 가 숫자를 끝까지 읽어야만 보인다. 0 이면 부호도 색도 없다.
 *
 * 테두리는 없다. 채움만으로 격자와 갈린다.
 */
function PeriodSummary(props: {
  incomeMeso: number
  expenseMeso: number
}): React.JSX.Element {
  const net = props.incomeMeso - props.expenseMeso
  return (
    <View
      testID="cashbook-period-summary"
      className="flex-row items-end justify-between gap-3 rounded-xl bg-surface px-3.5 py-3"
    >
      <View className="shrink">
        <Text className="text-11 font-bold tracking-wide text-text-muted">순수익</Text>
        <Text
          testID="cashbook-summary-net"
          numberOfLines={1}
          className={`mt-1 text-2xl font-bold ${
            net > 0 ? 'text-rise-ink' : net < 0 ? 'text-fall-ink' : 'text-text'
          }`}
          style={TABULAR_NUMS}
        >
          {net > 0 ? '+' : net < 0 ? '−' : ''}
          {formatMesoCompact(Math.abs(net))}{' '}
          {/* 단위는 작은 글자로 격하하되 사이에 진짜 공백을 남긴다. 마진으로만 띄우면 읽히는
              문자열이 `N메소`로 붙어 스크린리더가 이어 읽는다. */}
          <Text className="text-xs font-normal text-text-muted">메소</Text>
        </Text>
      </View>

      <View testID="cashbook-summary-sources" className="shrink-0 items-end gap-1">
        <SourceRow
          testID="cashbook-summary-income"
          label="수입"
          sign="+"
          amount={props.incomeMeso}
          tone="text-rise-ink"
        />
        <SourceRow
          testID="cashbook-summary-expense"
          label="지출"
          sign="−"
          amount={props.expenseMeso}
          tone="text-fall-ink"
        />
      </View>
    </View>
  )
}

/**
 * 그날 목록의 한 줄. 누를 수 있어 보여야 한다.
 *
 * 글자 둘(이름 · 금액)만 놓으면 줄이 목록이 아니라 요약으로 보인다. 바로 위 두 줄
 * (수입/지출 합계)이 정확히 그 모양이라 눈이 같은 것으로 묶는다. 셋으로 가른다.
 *
 * ① 줄마다 카드 하나. 합계도 카드 한 줄이지만 왼쪽이 색 점이라 표식 · 화살촉이 있는 줄과 갈린다.
 * ② 왼쪽에 수입 · 지출 표식. 수입은 `ProfitIcon`, 지출은 `ShoppingCartIcon`.
 * ③ 오른쪽에 화살촉. 눌러서 들어가는 줄에 이 저장소가 쓰는 표식 그대로다.
 *
 * 캐시로 낸 지출만 원으로 적는다. 환산을 안 하므로 메소로 적을 값이 없다.
 *
 * 자동 줄(보스 결정석 · 아이템 판매)도 여기서 못 고치는데 같은 카드를 쓴다. 셋 다 눌러서
 * 무언가가 일어나는 줄이기 때문이다. 일어나는 일은 화살촉이 미리 말한다. `›`(간다) 대
 * `⌄`/`⌃`(편다). 읽어 주는 이름도 함께 갈린다(`고치기` · `펼치기`/`접기` · `보스 수익에서 보기`).
 * 아이콘은 자동 줄 둘 다 수익이라 `ProfitIcon` 이다. 둘을 가르는 것은 그림이 아니라 이름이다.
 */
/** 초상 한 변 · 칸 폭 · 칸 사이. 여섯 칸(44 × 6 + 6 × 5 = 294)이 가장 좁은 줄 카드 안에 들어가는 값이다. */
const BOSS_PORTRAIT_PX = 40
export const BOSS_SLOT_PX = 44
export const BOSS_SLOT_GAP_PX = 6

/** 한 줄에 서는 마리 수. 레이아웃의 결과가 아니라 여기서 정한다. */
const BOSSES_PER_ROW = 6

function chunkBosses(bosses: readonly DefeatedBoss[]): DefeatedBoss[][] {
  const rows: DefeatedBoss[][] = []
  for (let index = 0; index < bosses.length; index += BOSSES_PER_ROW) {
    rows.push(bosses.slice(index, index + BOSSES_PER_ROW))
  }
  return rows
}

/**
 * 펼친 결정석 줄의 타일 판. 그날 잡은 보스를 초상으로 편다.
 *
 * 칸 모양은 파티 스케줄의 보스 선택 줄(`BossPickerTray`)과 같다. 원형 초상이 옅은 그림자로 뜨고, 그 아래에 난이도
 * 이름 전부를 적은 배지가 선다. 같은 보스 묶음이 두 화면에서 다르게 생기지 않게 하려는 것이다.
 *
 * 마리당 금액은 안 적는다. 줄 머리가 합계를 이미 들고 있고, 마리당 금액은 파티원 수·정가와
 * 함께 봐야 뜻이 생긴다. 여기서 답하는 질문은 얼마 가 아니라 무엇 이다.
 *
 * 한 줄에 여섯이고, 여섯씩 끊은 배열을 줄마다 그린다. 줄 묶음은 가운데에 서서 넓은 기기에서도 칸 사이가 6 이다.
 *
 * 이름은 없고 그 자리를 접근성 이름이 받는다(난이도 + 보스).
 */
function DefeatedBossTiles(props: { rowKey: string; bosses: readonly DefeatedBoss[] }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const shadow = boxShadowOf(definition.shadowColor, PORTRAIT_SHADOW)
  return (
    <View
      testID={`cashbook-row-bosses-${props.rowKey}`}
      className="mx-2.5 mb-2.5 gap-y-2.5 rounded-[10px] bg-card-inset pb-2.5 pt-3"
    >
      {chunkBosses(props.bosses).map((row, rowIndex) => (
        <View
          key={`${row[0].bossKey}|${row[0].difficulty}`}
          testID={`cashbook-boss-row-${rowIndex}`}
          className="flex-row justify-center"
          style={{ gap: BOSS_SLOT_GAP_PX }}
        >
          {row.map((boss) => (
            <View
              key={`${boss.bossKey}|${boss.difficulty}`}
              testID={`cashbook-boss-slot-${boss.bossKey}|${boss.difficulty}`}
              className="items-center"
              style={{ width: BOSS_SLOT_PX }}
            >
              <View testID={`cashbook-boss-tile-${boss.bossKey}|${boss.difficulty}`} className="items-center gap-1">
                <View style={{ borderRadius: BOSS_PORTRAIT_PX / 2, boxShadow: shadow }}>
                  <BossPortrait
                    portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
                    // 이름 줄이 없으므로 그 정보는 여기서만 말한다.
                    label={`${DIFFICULTY_NAME[boss.difficulty]} ${boss.bossName}`}
                    size={BOSS_PORTRAIT_PX}
                  />
                </View>
                {/* 배지 줄은 칸 사이까지 쓴다. 칸 폭(44)에 가두면 `익스트림`(약 49)이 두 줄로 꺾인다. 이웃 배지와는 겹치지 않는다. */}
                <View
                  testID={`cashbook-boss-badge-${boss.bossKey}|${boss.difficulty}`}
                  className="items-center"
                  style={{ width: BOSS_SLOT_PX + BOSS_SLOT_GAP_PX, marginHorizontal: -BOSS_SLOT_GAP_PX / 2 }}
                >
                  <Badge variant={boss.difficulty} size="xs">
                    {DIFFICULTY_NAME[boss.difficulty]}
                  </Badge>
                </View>
              </View>
            </View>
          ))}
          {/* 덜 찬 줄을 빈 칸으로 채운다. 안 채우면 남은 칸이 가운데로 모여 앞줄과 격자가 안 맞는다. */}
          {Array.from({ length: BOSSES_PER_ROW - row.length }, (_, index) => (
            <View key={`empty-${index}`} testID={`cashbook-boss-slot-empty-${index}`} style={{ width: BOSS_SLOT_PX }} />
          ))}
        </View>
      ))}
    </View>
  )
}

/**
 * 펼친 강화 줄. 그날 만진 장비가 **큰 금액부터** 서고, 장비마다 칸 하나다.
 *
 * 칸 하나를 누르면 그 장비의 보정 시트가 열린다. 합친 줄의 기록 칸(`MergedRecordTile`)과 같은 모양이라 칸 하나가 시트 하나라는
 * 것이 앱 전체에서 같다. 결정석처럼 타일을 안 쓴다. 장비에는 초상이 없고 여기서 보려는 것이 **어디에 썼나** 다.
 *
 * 보정한 칸은 금액 아래에 앱이 매긴 금액을 취소선으로 둔다. 그림을 못 찾은 장비는 그림 자리 없이 이름부터 선다.
 */
function EnhancedItemRows(props: {
  rowKey: string
  items: readonly EnhancedItem[]
  onOpenItem: (item: EnhancedItem) => void
}): React.JSX.Element {
  return (
    <View testID={`cashbook-row-items-${props.rowKey}`} className="mx-2.5 mb-2.5 gap-y-1.5">
      {props.items.map((item) => {
        // 장비 표에 없는 장비는 key 가 없어 이름으로 묶였다. 그 이름이 곧 칸의 신원이다.
        const itemId = item.itemKey ?? item.targetItem
        const facts = enhancedItemFactsOf(item)
        const icon = enhancedItemIconOf(item)
        return (
          <Pressable
            key={itemId}
            role="button"
            testID={`cashbook-item-row-${itemId}`}
            aria-label={facts.label}
            onPress={() => props.onOpenItem(item)}
            className="min-h-[49px] flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-2.5 py-2"
          >
            {icon !== null && (
              <Image
                testID={`cashbook-item-image-${itemId}`}
                source={icon}
                className="h-6 w-6 shrink-0"
                resizeMode="contain"
                aria-hidden
              />
            )}
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-xs font-semibold text-text">
                {item.targetItem}
              </Text>
              <View testID={`cashbook-item-detail-${itemId}`} className="flex-row gap-2">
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
                <Text
                  testID={`cashbook-item-api-${itemId}`}
                  className="text-11 text-text-disabled line-through"
                  style={TABULAR_NUMS}
                >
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

/**
 * 펼친 판매 줄의 판. 한 줄에 그림 · 이름 · 판매 금액(분배 후)이다.
 *
 * 강화 줄의 판과 같은 모양이다. 그림은 보스 수익 드롭 시트와 같은 `dropItemIconOf` 로 찾아 같은 아이템이 두 화면에서
 * 다르게 생기지 않는다. 못 찾으면 그림 자리 없이 이름부터 선다(사용자 지정). 같은 아이템을 둘 팔면 줄이 둘이라 칸의
 * 신원은 차례다.
 */
function SoldItemRows(props: { rowKey: string; items: readonly SoldItem[] }): React.JSX.Element {
  return (
    <View
      testID={`cashbook-row-items-${props.rowKey}`}
      className="mx-2.5 mb-2.5 gap-y-1.5 rounded-[10px] bg-card-inset px-2.5 py-2.5"
    >
      {props.items.map((item, index) => {
        const icon = dropItemIconOf(item.itemKey)
        return (
          <View key={index} testID={`cashbook-sold-item-${props.rowKey}-${index}`} className="flex-row items-center gap-2">
            {icon !== null && (
              <Image
                testID={`cashbook-sold-item-image-${props.rowKey}-${index}`}
                source={icon}
                className="h-5 w-5 shrink-0"
                resizeMode="contain"
                aria-hidden
              />
            )}
            <Text numberOfLines={1} className="shrink text-11 text-text-muted">
              {item.itemName}
            </Text>
            <Text className="ml-auto shrink-0 text-xs font-semibold text-rise-ink" style={TABULAR_NUMS}>
              {formatMesoSigned(item.payoutMeso, '+')}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

/** 고른 날 합계 카드의 반쪽. 색 점 · 이름 · 금액이 한 줄이고 금액은 반쪽 오른쪽 끝에 맞춘다. */
function DayTotalHalf(props: {
  label: string
  sign: '+' | '−'
  amount: number
  tone: 'rise' | 'fall'
}): React.JSX.Element {
  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
      <View className={`h-2 w-2 rounded-full ${props.tone === 'rise' ? 'bg-rise-ink' : 'bg-fall-ink'}`} />
      <Text className="text-xs text-text-muted">{props.label}</Text>
      <Text
        numberOfLines={1}
        className={`ml-auto shrink text-sm font-semibold ${props.tone === 'rise' ? 'text-rise-ink' : 'text-fall-ink'}`}
        style={TABULAR_NUMS}
      >
        {formatMesoSigned(props.amount, props.sign)}
      </Text>
    </View>
  )
}

/** 태블릿의 그날 목록 한 열. 그 열의 합계가 머리이고, 줄이 없는 날에도 머리는 남는다 */
function DayColumn(props: { testID: string; total: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return (
    <View testID={props.testID} className="min-w-0 flex-1 gap-1.5">
      <View className="mb-1 flex-row rounded-[14px] bg-surface px-3.5 py-3">{props.total}</View>
      {props.children}
    </View>
  )
}

/** 메모가 있는 기록의 제목 뒤 아이콘. lucide 아이콘은 `testID` 를 받지 못해 상자가 든다. */
function MemoMark(props: { testID: string }): React.JSX.Element {
  return (
    <View testID={props.testID} className="shrink-0">
      <StickyNoteIcon className="h-[11px] w-[11px] text-text-muted" strokeWidth={2} aria-hidden />
    </View>
  )
}

/** 줄 카드의 머리 한 줄(표식 · 두 줄 · 금액 · 화살촉). 기록 줄과 합친 줄이 함께 쓰는 부품. */
function RowHeader(props: {
  rowKey: string
  card: RecordCard
  amountText: string
  income: boolean
  rowIcon: ImageAssetRef | null
  Chevron: typeof ChevronRightIcon
  /** 읽어 주는 이름 끝의 할 일. `고치기` · `펼치기` · `접기` */
  action: string
  /** 펼칠 수 없는 줄이면 `undefined` */
  expanded: boolean | undefined
  /** 메모가 있는 손입력 줄. 제목 뒤에 메모 아이콘이 선다 */
  memo: boolean
  onPress: () => void
}): React.JSX.Element {
  const { rowKey, card, income, rowIcon, Chevron } = props
  const Icon = income ? ProfitIcon : ShoppingCartIcon
  return (
    <Pressable
      role="button"
      testID={`cashbook-row-${rowKey}`}
      // 자동 줄은 고치러 가는 것이 아니라 보러 가는 것이다. 읽어 주는 이름이 그 사실을 말해야
      // 눌렀더니 시트가 안 열린다 가 고장으로 읽히지 않는다.
      // 둘째 줄까지 읽는다. 강화 줄은 제목이 모두 `강화` 라 둘째 줄이 있어야 줄이 갈린다.
      aria-label={`${card.title}${card.detail === null ? '' : ` ${card.detail}`}${props.memo ? ' 메모 있음' : ''} ${props.action}`}
      aria-expanded={props.expanded}
      onPress={props.onPress}
      className="flex-row items-center gap-2.5 py-3 pl-3 pr-2.5"
    >
      {/* 자리는 그림이 있든 없든 **같은 28**다. 크기가 갈리면 줄 높이가 흔들려 목록이
          울퉁불퉁해진다.

          바탕은 아이콘일 때만 칠한다(사용자 지정). 선 아이콘은 색 있는 판이 있어야 표식으로
          읽히지만 게임 그림은 그 자체가 이미 그림이라, 뒤에 원을 깔면 두 그림이 겹쳐 보인다. */}
      <View
        testID={`cashbook-row-icon-${rowKey}`}
        className={`h-7 w-7 items-center justify-center rounded-full ${
          rowIcon !== null ? '' : income ? 'bg-rise-tint' : 'bg-fall-tint'
        }`}
      >
        {rowIcon === null ? (
          <Icon
            className={`h-4 w-4 ${income ? 'text-rise-ink' : 'text-fall-ink'}`}
            strokeWidth={2}
            aria-hidden
          />
        ) : (
          <Image
            testID={`cashbook-row-image-${rowKey}`}
            source={rowIcon}
            className="h-6 w-6"
            resizeMode="contain"
            aria-hidden
          />
        )}
      </View>

      {/* 첫 줄은 캐릭터 · 제목, 둘째 줄은 무엇을 얼마나다. 분류마다 다른 규칙은 화면이 아니라
          `recordCardOf` 가 든다. */}
      <View className="min-w-0 flex-1">
        {/* 제목이 길면 제목이 먼저 줄고 메모 아이콘은 남는다. 아이콘은 읽어 주지 않아 이름이 `메모 있음` 을 말한다. */}
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} testID={`cashbook-row-title-${rowKey}`} className="shrink text-xs font-semibold text-text">
            {card.title}
          </Text>
          {props.memo && <MemoMark testID={`cashbook-row-memo-${rowKey}`} />}
        </View>
        {card.detail !== null && (
          <Text
            numberOfLines={1}
            testID={`cashbook-row-detail-${rowKey}`}
            className="text-11 text-text-muted"
            style={TABULAR_NUMS}
          >
            {card.detail}
          </Text>
        )}
      </View>

      <Text
        className={`shrink-0 text-xs font-semibold ${income ? 'text-rise-ink' : 'text-fall-ink'}`}
        style={TABULAR_NUMS}
      >
        {props.amountText}
      </Text>
      {/* 화살촉이 상자를 하나 쓰는 이유는 lucide 아이콘이 `testID` 를 SVG 안으로 안 흘려보내
          화살촉이 사라졌다 를 테스트가 못 잡기 때문이다. 상자는 `shrink-0` 도 함께 든다.

*/}
      <View testID={`cashbook-row-chevron-${rowKey}`} className="shrink-0">
        <Chevron className="h-4 w-4 text-text-disabled" strokeWidth={2} aria-hidden />
      </View>
    </Pressable>
  )
}

function DayRecordRow(props: {
  entry: DayRecord
  expanded: boolean
  onPress: () => void
  /** 펼친 강화 줄의 장비 칸을 누르면 */
  onOpenEnhancedItem: (item: EnhancedItem) => void
}): React.JSX.Element {
  const { entry, expanded } = props
  // 금액 글자 · 수입 지출 · 그림 · 펼침은 웹 페이지와 같은 함수가 정한다.
  const facts = dayRowFacts(entry)
  const rowKey = facts.key
  /**
   * 펼칠 수 있는 줄은 둘이다. 결정석은 잡은 보스를, 강화는 만진 장비를 편다. 판매 줄은 둘 중
   * 어느 칸도 안 갖는 타입이라(`AutoDayRecord` 가 합집합이다) 분기를 잘못 쓰면 컴파일 단계에서
   * 걸린다.
   */
  const bosses = entry.kind === 'bossCrystal' ? entry.bosses : null
  const items = entry.kind === 'enhancement' ? entry.items : null
  const soldItems = entry.kind === 'dropSale' ? entry.items : null
  const expandable = facts.expandable
  const isOpen = expanded && expandable

  return (
    // 줄과 펼친 판이 테두리 없는 카드 하나다. 판이 카드 밖에 따로 붙으면 둘 사이에 다시 경계 선이 필요해진다.
    <TutorialAnchor name="cashbook-sale-row" of={rowKey} testID={`cashbook-row-card-${rowKey}`} className="rounded-[14px] bg-surface">
      <RowHeader
        rowKey={rowKey}
        card={facts.card}
        amountText={facts.amountText}
        income={facts.income}
        rowIcon={facts.icon}
        // 무슨 일이 일어날지 미리 말하는 화살촉. 같은 카드 두 줄이 서로 다르게 반응하는데 그림이 같으면 그것이 고장으로 읽힌다.
        Chevron={!expandable ? ChevronRightIcon : isOpen ? ChevronUpIcon : ChevronDownIcon}
        action={!expandable ? '고치기' : isOpen ? '접기' : '펼치기'}
        expanded={expandable ? isOpen : undefined}
        memo={facts.memo}
        onPress={props.onPress}
      />
      {isOpen && bosses !== null && <DefeatedBossTiles rowKey={rowKey} bosses={bosses} />}
      {isOpen && items !== null && (
        <EnhancedItemRows rowKey={rowKey} items={items} onOpenItem={props.onOpenEnhancedItem} />
      )}
      {isOpen && soldItems !== null && <SoldItemRows rowKey={rowKey} items={soldItems} />}
    </TutorialAnchor>
  )
}

/**
 * 손으로 적은 기록을 같은 주인 · 같은 분류마다 합친 줄. 누르면 그 자리에서 기록마다 칸이 펼쳐지고, 칸을 누르면 그 기록의
 * 시트가 열린다. 합친 뒤에는 기록을 고칠 곳이 그 칸뿐이다.
 */
function MergedRecordRow(props: {
  row: MergedDayRow
  expanded: boolean
  onToggle: () => void
  onOpenRecord: (entry: ManualDayRecord) => void
}): React.JSX.Element {
  const { row, expanded } = props
  const facts = dayRowFacts(row)
  const rowKey = facts.key
  return (
    <View testID={`cashbook-row-card-${rowKey}`} className="rounded-[14px] bg-surface">
      <RowHeader
        rowKey={rowKey}
        card={facts.card}
        amountText={facts.amountText}
        income={facts.income}
        rowIcon={facts.icon}
        Chevron={expanded ? ChevronUpIcon : ChevronDownIcon}
        action={expanded ? '접기' : '펼치기'}
        expanded={expanded}
        // 접힌 합친 줄에는 메모 아이콘을 세우지 않는다. 메모가 있는 기록은 펼친 칸이 알린다.
        memo={false}
        onPress={props.onToggle}
      />
      {expanded && (
        <View testID={`cashbook-merged-tiles-${rowKey}`} className="mx-2.5 mb-2.5 gap-y-1.5">
          {row.records.map((entry) => (
            <MergedRecordTile key={entry.record.id} entry={entry} onPress={() => props.onOpenRecord(entry)} />
          ))}
        </View>
      )}
    </View>
  )
}

/**
 * 펼친 합친 줄의 기록 칸 하나. 칸 하나가 눌러서 시트를 여는 단위라, 판 하나에 줄을 늘어놓지 않고 칸마다 card-inset 이다.
 *
 * 최소 높이 49 는 두 줄 칸의 높이. 둘째 줄이 없는 칸(헥사 스탯 · 장비)도 높이가 같다.
 */
function MergedRecordTile(props: { entry: ManualDayRecord; onPress: () => void }): React.JSX.Element {
  const { record } = props.entry
  const income = props.entry.kind === 'income'
  const tile = recordTileOf(props.entry)
  const icon = recordIconOf(props.entry)
  return (
    <Pressable
      role="button"
      testID={`cashbook-merged-tile-${record.id}`}
      aria-label={`${tile.title}${tile.detail === null ? '' : ` ${tile.detail}`}${record.memo === undefined ? '' : ' 메모 있음'} 고치기`}
      onPress={props.onPress}
      className="min-h-[49px] flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-2.5 py-2"
    >
      {/* 그림이 없는 기록(직접 친 이름)은 판매 줄의 판처럼 그림 자리 없이 이름부터 선다. */}
      {icon !== null && (
        <Image
          testID={`cashbook-merged-tile-image-${record.id}`}
          source={icon}
          className="h-6 w-6 shrink-0"
          resizeMode="contain"
          aria-hidden
        />
      )}
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="shrink text-xs font-semibold text-text">
            {tile.title}
          </Text>
          {record.memo !== undefined && <MemoMark testID={`cashbook-merged-tile-memo-${record.id}`} />}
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

/** 체크 박스가 부르는 그 주 결정석 몫. 모듈에 두어야 폼의 효과가 렌더마다 다시 돌지 않는다 */
function loadWeekCrystal(ocid: string, dateKey: string, onWait: () => void): Promise<number> {
  return loadWeekCrystalMeso(ocid, dateKey, new Date(), onWait)
}

/** 지출 시트가 열 기록. 수입으로 저장된 메소마켓 환전도 그 시트에서 적었으므로 지출 모양으로 바꿔 연다 */
function spendViewOf(entry: ManualDayRecord): SpendRecord {
  return entry.kind === 'spend' ? entry.record : exchangeSpendViewOf(entry.record)
}

export function CashbookScreen(): React.JSX.Element {
  /**
   * 렌더당 한 번만 만드는 지금. 두 번 부르면 두 시각이 기간 경계를 사이에 두고 갈려 오늘 과
   * 기간 라벨이 서로 다른 기간을 가리킬 수 있다.
   */
  const now = new Date()
  // 보는 기간과 고른 날. 축 둘(주간 · 월간)과 이동 규칙은 웹 페이지와 함께 쓴다.
  const period = useCashbookPeriod(now)
  const { selectedDateKey, todayDateKey, todayMonthKey, heatMonthKey } = period
  // 시작 주 목요일과 기록 시작일 사이의 날은 보스 기록만 보인다. 손으로 적는 기록은 시작일부터라 새 기록은 시작일로 연다.
  const newEntryDateKey = selectedDateKey < period.entryFloorDateKey ? period.entryFloorDateKey : selectedDateKey
  const navigation = useScreenNavigation()
  /**
   * today 빠른 이동의 가계부 분류 칸이 보낸 분류. 있으면 그 분류의 새 수입 폼을 연 채로 그린다. 이 화면은 today 에서
   * 올 때 새로 마운트되므로 고른 날이 곧 오늘이고, 시트도 오늘 날짜로 열린다.
   */
  const routeParams = useRoute<RouteProp<TabParamList, 'Cashbook'>>().params
  const quickLinkCategory = routeParams?.incomeCategory
  /**
   * 거래 내역의 `거래로 이동` 이 보낸 기록. 이 화면은 거래 내역 아래에 마운트된 채라 처음 값이 아니라 효과에서 받는다.
   */
  const tradeTarget = routeParams?.trade
  const gradeContext = useMvpGradeContext()
  const runAfterTransition = useRunAfterTransition()
  /**
   * 시트가 무엇을 하고 있나. 셋이다.
   *
   * `'income'`·`'expense'` 는 새로 적는다. `ManualDayRecord` 면 그것을 고친다. 수입인지 지출인지(`kind`)도 그 안에
   * 있으므로 어느 시트를 열까 와 무엇을 채울까 가 한 값에서 나온다. 자동 줄은 타입이 막아
   * 여기 못 들어온다.
   */
  const [sheet, setSheet] = useState<'income' | 'expense' | ManualDayRecord | null>(() =>
    quickLinkCategory === undefined ? null : 'income',
  )
  /** 새 수입 시트를 이 분류의 폼으로 바로 연다. today 빠른 이동으로 들어올 때만 있다. */
  const [startCategory, setStartCategory] = useState<IncomeCategoryKey | undefined>(quickLinkCategory)
  /**
   * 마지막으로 받은 `거래로 이동` 기록. 손입력이면 받은 그 렌더에서 수정 시트를 연다. 효과에서 열면 그린 뒤에 상태를 바꿔 한 번
   * 더 그린다. 파라미터를 지우고 기간을 옮기는 일은 아래 효과가 한다.
   */
  const [receivedTrade, setReceivedTrade] = useState<typeof tradeTarget>(undefined)
  if (tradeTarget !== undefined && tradeTarget !== receivedTrade) {
    setReceivedTrade(tradeTarget)
    if (tradeTarget.kind === 'entry') setSheet(tradeTarget.entry)
  }
  /**
   * 펼쳐 둔 결정석 줄. 한 번에 하나다. 값은 `rowKeyOf` 가 만든 줄의 신원
   * (`bossCrystal:{ocid}`)이고, 그것이 날짜를 안 들고 있으므로 날을 바꿀 때 여기서 지워야 한다.
   */
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null)
  /** 보정 시트가 연 강화 장비 칸. 시트는 고른 날의 줄에서만 열려 그 날이 강화한 날이다 */
  const [correctingItem, setCorrectingItem] = useState<EnhancedItem | null>(null)
  const [lastPointRate, setLastPointRate] = useState<number | null>(null)
  /** 캐릭터별 마지막 사냥. 사냥 계산기에서 캐릭터를 고르면 그 몫이 선다. */
  const [lastHunts, setLastHunts] = useState<LastHunts>({})
  /** 캐릭터별 친 메소 획득량. 사냥 계산기 · 핸즈에서 캐릭터를 고르면 넥슨 값과 견준다. */
  const [typedMesoRates, setTypedMesoRates] = useState<TypedMesoRates>({})
  /** 새 헥사 폼의 두 체크. 기억이 없으면 둘 다 꺼져 있다. */
  const [hexaStorageChecks, setHexaStorageChecks] = useState<HexaStorageChecks>({ useStorage: false, storageAsSpend: false })
  /** 보내는 캐릭터별 마지막 수입 이전과 던전별 마지막 에픽던전 리워드. 새 지출 폼이 그 몫을 세운다. */
  const [lastBossIncomeTransfers, setLastBossIncomeTransfers] = useState<LastBossIncomeTransfers>({})
  const [lastEpicDungeonRewards, setLastEpicDungeonRewards] = useState<LastEpicDungeonRewards>({})
  /**
   * 시트의 캐릭터 고르개가 쓸 목록. 화면이 읽는다(시트는 `storage/` 를 모른다).
   * 들어올 때 한 번이면 된다. 추적 목록이 시트를 여는 사이에 바뀌지 않는다.
   */
  const [characters, setCharacters] = useState<
    Array<{ ocid: string; name: string; level: number | null; worldKey: string | null }>
  >([])
  /** 시트의 캐릭터 칸에 캐릭터 뒤로 서는 메이플 ID. 캐릭터 목록과 같이 들어올 때 한 번 읽는다. */
  const [accounts, setAccounts] = useState<readonly SheetAccount[]>([])

  // 파라미터는 받자마자 지운다. 탭 파라미터는 스택에 남아, 안 지우면 탭을 떠났다 돌아올 때 시트가 다시 열린다.
  useEffect(() => {
    if (quickLinkCategory !== undefined) navigation.setParams({ incomeCategory: undefined })
  }, [quickLinkCategory, navigation])

  /**
   * 데이터의 소유자는 부모 층이다. 이 화면은 **진행 상태를 구독하고 다시 불러 달라고 부탁만** 한다.
   *
   * 무엇을 다시 부를지(오늘·과거)는 그쪽이 정한다. 회차가 쓴 기록은 표의 판을 올리고, 그 표를 읽는 쿼리가
   * 무효화되어 아래 달 읽기가 스스로 다시 읽는다.
   */
  const ledger = useLedgerData()
  // 새로 로그인한 기기는 보는 달의 기록을 여기서 받는다. 받기 전에는 금액 · 목록을 그리지 않는다.
  const records = useLedgerRecords({ weeks: weeksOfMonth(heatMonthKey), whole: ['cashbook'] })
  // 시트는 달이 아니라 가계부 묶음을 본다. 시트를 연 채 받지 않은 달로 옮겨도 닫히지 않는다.
  const canEnter = useRecordGroupReceived('cashbook')
  /**
   * 머리 아래 한 줄이 읽는 값. **실시간 데이터를 마지막으로 받은 시각 하나**다.
   *
   * 페이지마다 따로 재지 않는다. 화면 다섯이 같은 실시간 원천을 공유하므로, 따로 재면 같은 한
   * 번의 조회로 그린 데이터인데 값이 갈린다. 적는 자리는 `syncSchedules` 회차와 오늘이 든 강화
   * 조회 둘뿐이고, 기기 DB 읽기와 과거 기간 조회는 거기 안 닿는다.
   */
  const fetchedAt = useRealtimeFetchedAt()

  // **강화 사용 내역을 받는 유일한 당김**이다. 이 화면만 그 값을 그린다.

  /**
   * **창 전체**를 층에 알린다. 그 범위의 강화 사용 내역을 층이 Open API 에서 받는다.
   *
   * 보이는 격자만 알리면 이웃 달이 기기 DB 에 없는 채로 남아, 옮겼을 때 그릴 것이 없다. 창을
   * 통째로 넘겨 **창 안은 언제나 받아 둔 상태**로 만든다(사용자 지시). 이미 받아 둔 날은 조회
   * 원장이 걸러 내므로 두 번 받지 않고, 그래서 두 번째부터는 회차가 거의 비어 있다.
   *
   * 범위가 **달 단위라 주간 이동이 달을 안 넘으면 회차가 아예 안 돈다**(층이 같은 범위를
   * 걸러 낸다). 층이 마운트에서 쓰는 기본값도 같은 창이라 첫 진입에서 회차가 하나다.
   *
   * **한도 아래로는 안 내려간다**(`apiWindowRange`). 넥슨은 2년까지 주지만 앱은 1년 6개월로
   * 끊는다. 기기 DB 읽기(`useMonthDays`)는 그 한도를 안 봐서, 이미 받아 둔 옛 달은 그대로 그려진다.
   */
  const { requestDateRange } = ledger
  useEffect(() => {
    requestDateRange(apiWindowRange(heatMonthKey, todayDateKey))
  }, [heatMonthKey, todayDateKey, requestDateRange])

  // KST 자정을 넘기면 다시 그린다. `now` 가 렌더의 값이라 안 그리면 오늘이 어제에 머문다.
  useResetBoundaryTick()

  /**
   * 칸 금액. **달 단위로 다섯 달을 들고 있는다**(보는 달 ± 2). 옮기자마자 그려지도록.
   *
   * 다시 읽는 계기는 여기 없다. 이 화면의 저장 · 층의 회차 · 남의 화면(가격 입력 · 보스 수익)의 쓰기가 표의 판을 올리면
   * 그 표를 적은 쿼리가 무효화되고, 보고 있는 동안이면 그 자리에서 다시 읽는다. 전에는 저장 토큰과 층의 회차 수를 견줘
   * 다시 읽었고, 포커스마다 판을 비교했다.
   */
  const monthDays = useMonthDays({ viewMonthKey: heatMonthKey, todayMonthKey, paused: ledger.collecting })

  /**
   * 고른 날이 **창 안인가**. 창 안이면 달 읽기가 답을 내므로 따로 안 읽는다.
   *
   * 창 밖은 드물다. 이번 달 격자의 다음 달 칸이 그 자리다(고른 날은 미래로 가도 격자는 안 넘어간다). 그 날만 하루
   * 범위의 쿼리로 읽는다. 아직 안 온 것과 영영 안 올 것을 안 가르면, 첫 렌더에서 달 읽기가 도착하기 전에 하루 조회가
   * 한 번 더 돈다.
   */
  const selectedInWindow = monthWindow(heatMonthKey, todayMonthKey).includes(monthKeyOf(selectedDateKey))
  const outsideDay = useLedgerDays(
    { from: selectedDateKey, to: selectedDateKey },
    !selectedInWindow && !ledger.collecting,
  )

  useEffect(() => {
    void loadLastPointRate().then(setLastPointRate)
    void loadLastHunts().then(setLastHunts)
    void loadTypedMesoRates().then(setTypedMesoRates)
    void loadHexaStorageChecks().then(setHexaStorageChecks)
    void loadLastBossIncomeTransfers().then(setLastBossIncomeTransfers)
    void loadLastEpicDungeonRewards().then(setLastEpicDungeonRewards)
    void loadTrackedCharacters().then(setCharacters)
    void loadSheetAccounts().then(setAccounts, () => undefined)
  }, [])

  /**
   * 새 기록의 저장. 토스트와 다시 던지기는 core `record-actions` 가 한다. 저장한 값은 다음 새 기록의 기본값으로 든다.
   * 다시 읽지 않고 저장과 같은 규칙으로 든다.
   */
  async function saveIncome(draft: IncomeDraft, sheet: IncomeSheetState = {}): Promise<void> {
    await saveIncomeRecord(draft, sheet)
    // 방금 적은 사냥이 그 캐릭터의 다음 기본값이다.
    setLastHunts((current) => nextLastHunts(draft, current))
    setTypedMesoRates((current) => nextTypedMesoRates(draft, sheet, current))
  }

  async function saveSpend(draft: SpendDraft, sheet: SpendSheetState = {}): Promise<void> {
    await saveSpendRecord(draft, sheet)
    // 시세는 방금 저장한 값이 다음 기본값이다.
    if (draft.pointPer100mMeso !== null) setLastPointRate(draft.pointPer100mMeso)
    // 헥사 체크도 같다. 다음 새 헥사 폼이 이 상태로 열린다.
    const hexa = draft.hexa
    if (hexa !== null) setHexaStorageChecks({ useStorage: hexa.useStorage, storageAsSpend: hexa.storageAsSpend })
    // 수입 이전 · 에픽던전도 저장과 같은 규칙으로 든다.
    setLastBossIncomeTransfers((current) => nextLastBossIncomeTransfers(draft, sheet, current))
    setLastEpicDungeonRewards((current) => nextLastEpicDungeonRewards(draft, current))
  }

  /**
   * 줄을 누르면. 손입력은 시트, 자동은 보스 수익 탭이다.
   *
   * 자동 줄을 여기서 고치게 하면 두 곳에서 고칠 수 있게 되어 어느 쪽이 참인지 사라진다.
   * 삭제도 없다. 여기서 지워도 원천이 그대로라 다음에 읽으면 되살아난다.
   */
  function openRecord(entry: DayRecord): void {
    if (isManualRecord(entry)) {
      setSheet(entry)
      return
    }
    /**
     * 자동 줄은 안 나간다. 그 자리에서 편다. 펼친 판은 읽기 전용이라 두 곳에서 고칠 수 있게 되지 않는다. 탭을 옮기면
     * 고른 날과 보던 기간을 함께 잃어 그 날의 다른 줄을 못 본다.
     *
     * 판매 줄도 편다. 가계부는 판 것만 보여 주고 값을 넣을 일은 보스 수익 탭이 든다.
     */
    toggleRow(rowKeyOf(entry))
  }

  /** 줄 하나 펴고 접기. 펼친 줄은 한 번에 하나. */
  function toggleRow(key: string): void {
    setExpandedRowKey((current) => (current === key ? null : key))
  }

  /** 날 고르기. 펼친 판은 그 날의 것이라 접는다. 줄의 신원이 날짜를 안 들어 여기서 접지 않으면 다른 날의 줄이 펼쳐진 채로 남는다 */
  function selectDate(dateKey: string): void {
    setExpandedRowKey(null)
    period.selectDate(dateKey)
  }

  /**
   * `거래로 이동` 으로 온 기록. 손입력의 수정 시트는 위에서 받은 렌더에 열었고, 드롭은 가격 입력 카드를 바로 연다. 그 날짜가 든
   * 기간으로 옮겨 날짜를 고르는 일은 거래 내역이 빠지는 전환이 끝난 뒤에 한다. 기간을 옮기면 조회 회차와 달 읽기가 시작되는데,
   * 전환 · 시트가 열리는 때와 겹치면 둘 다 느려진다. 시트는 그 기록의 날짜로 열려 달 데이터가 없어도 된다. 날짜는 조회 한도
   * 안이다. 거래 내역이 가계부 시트와 같은 범위에서만 기록을 읽기 때문이다.
   *
   */
  useEffect(() => {
    if (tradeTarget === undefined) return
    navigation.setParams({ trade: undefined })
    // 전환 이벤트가 오지 않는 이동(이미 가계부가 보이던 때)에도 옮기도록 시간 제한을 둔다. 전환은 0.35초쯤이다.
    runAfterTransition(() => {
      setExpandedRowKey(null)
      period.showDate(tradeTarget.dateKey)
    }, 600)
    if (tradeTarget.kind === 'entry') return
    void openDropPriceCardOf({
      drop: tradeTarget.drop,
      characterName: tradeTarget.characterName,
      gradeContext,
      onError: (message) => useToastStore.getState().showError(message),
    })
    // 받은 기록이 바뀔 때만 돈다. 기간 · 등급이 바뀔 때 다시 열면 닫은 드롭 카드가 되살아난다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeTarget])

  /**
   * 그날 줄이 아직 안 왔나. **아직 안 읽었다** 와 **읽었더니 없더라** 는 다른 사실이라
   * 화면이 갈라 말해야 한다. 안 가르면 들어오자마자 빈 상태가 한 번 번쩍인다.
   *
   * 창 안의 날은 여기 안 걸린다. 달 읽기가 든 표가 곧 답이라 기다릴 것이 없다.
   */
  const cachedDayRecords = monthDays.recordsOn(selectedDateKey)
  /** 창 밖의 날을 따로 읽은 것. 쿼리 열쇠가 그 날짜라 다른 날의 값이 설 수 없다. */
  const outsideDayRecords =
    selectedInWindow || outsideDay.days === null ? null : (outsideDay.days[selectedDateKey] ?? NO_RECORDS)
  const dayLoading = records.state !== 'ready' || (cachedDayRecords === null && outsideDayRecords === null)
  /** 그릴 그날 목록. 창 안이면 달 읽기에서, 밖이면 따로 읽은 것에서 나온다. */
  const dayRecords = cachedDayRecords ?? outsideDayRecords ?? NO_RECORDS
  /**
   * 그릴 값. **회차가 도는 동안은 비운다**(사용자 지정).
   *
   * 회차 도중에 읽으면 그 시점의 DB 가 아직 자라는 중이라, 한 셀의 값이 종류가 도착할 때마다
   * 커진다(큐브 → 스타포스 → 잠재). 합산 자체는 언제나 완전하지만 재료가 덜 찼다.
   *
   * **범위까지 맞아야 그린다.** 회차가 끝난 순간부터 새 읽기가 도착하기까지 몇 밀리초가 있는데,
   * 그 사이에 이전 달의 값이 그려진다. 격자가 앞뒤 달의 날을 함께 그리므로 겹치는 날만 값이
   * 있고 나머지는 비어, 있던 것만 먼저 뜬 것처럼 보인다.
   *
   * 상태를 지우지 않고 **그릴 때만** 가린다. 효과에서 지우면 렌더가 한 번 더 돈다.
   */
  /**
   * 그릴 값. **읽어 둔 달을 다 합친 표**다.
   *
   * 범위를 대조하던 옛 규칙이 사라졌다. 표가 달로 끊겨 있어 다른 달의 값이 섞일 자리가 없고,
   * 앞뒤 달로 채운 칸은 어차피 금액을 안 그린다(`CalendarGrid` 가 `inPeriod` 로 거른다).
   */
  const shownAmounts = records.state === 'ready' ? monthDays.amounts : NO_AMOUNTS

  /** 화살표 · 겹화살표. 기간을 옮기면 고른 날도 옮겨 가므로 펼친 판을 접는다 */
  function movePeriod(delta: -1 | 1): void {
    setExpandedRowKey(null)
    period.movePeriod(delta)
  }

  function goToToday(): void {
    setExpandedRowKey(null)
    period.goToToday()
  }

  return (
    <>
      <CashbookView
        period={{ ...period, selectDate, movePeriod, goToToday }}
        fetchedAt={fetchedAt}
        amounts={shownAmounts}
        dayRecords={dayLoading ? null : dayRecords}
        expandedRowKey={expandedRowKey}
        banners={
          <>
            {/* 이 화면은 처치 날짜가 있는 기록만 읽어 결산 중에는 오늘 잡은 보스가 빠지는데, 그 말을 이 줄이 한다. */}
            <SettlementBanner testID="cashbook-settlement-banner" detail={SETTLEMENT_BANNER_DETAIL_LEDGER} />
            {/* 사냥 계산기의 메소 획득량은 시트 안에서 실패하지만 점검은 이 화면의 머리글 아래에서 알린다. */}
            <NexonMaintenanceBanner testID="cashbook-maintenance-banner" />
          </>
        }
        // 색만 테마에서 넘기고 컨트롤은 셸이 그대로 받는다.
        onRefresh={() => ledger.reload(['live', 'window', 'enhancement'])}
        onRetry={records.state === 'failed' ? records.retry : undefined}
        onOpenTradeHistory={() => {
          tapFeedback()
          navigation.navigate('TradeHistory')
        }}
        onToggleRow={toggleRow}
        onOpenRecord={openRecord}
        onOpenEnhancedItem={setCorrectingItem}
        onAdd={(kind) => {
          if (kind === 'income') setStartCategory(undefined)
          setSheet(kind)
        }}
      />

      {/* 시트는 조건부 마운트다. 마운트가 곧 열림이고 `onClose` 로 언마운트한다. */}
      {canEnter && (sheet === 'income' || (typeof sheet === 'object' && sheet?.kind === 'income' && sheet.record.exchange === undefined)) && (
        // 고치는 것이면 그 기록의 날짜로 연다. 고른 날이 아니다(둘은 지금 같지만 목록이
        // 여러 날을 걸치게 되는 날 갈린다).
        <IncomeSheet
          characters={characters}
          accounts={accounts}
          lastPointRate={lastPointRate}
          lastHunts={lastHunts}
          typedMesoRates={typedMesoRates}
          // 캐릭터의 메소 획득량. 시트는 `nexon/` 도 `storage/` 도 모른다.
          loadMesoRate={loadMesoRate}
          loadFragmentStorage={loadFragmentStorage}
          loadHuntCoreStorage={loadHuntCoreStorage}
          loadHuntFragmentFloor={loadHuntFragmentFloor}
          loadHuntCoreFloors={loadHuntCoreFloors}
          dateKey={typeof sheet === 'object' ? sheet.record.earnedOn : newEntryDateKey}
          todayDateKey={todayDateKey}
          earliestDateKey={period.entryFloorDateKey}
          editing={typeof sheet === 'object' ? sheet.record : undefined}
          startCategory={startCategory}
          onSave={
            typeof sheet === 'object' ? (draft) => saveRecordEdit(sheet, draft) : saveIncome
          }
          onSaveMany={saveIncomeRecords}
          onDelete={typeof sheet === 'object' ? () => removeManualRecord(sheet) : undefined}
          onClose={() => setSheet(null)}
        />
      )}
      {canEnter && (sheet === 'expense' ||
        (typeof sheet === 'object' && (sheet?.kind === 'spend' || sheet?.record.exchange !== undefined))) && (
        <SpendSheet
          characters={characters}
          accounts={accounts}
          dateKey={typeof sheet === 'object' ? spendViewOf(sheet).spentOn : newEntryDateKey}
          todayDateKey={todayDateKey}
          earliestDateKey={period.entryFloorDateKey}
          lastPointRate={lastPointRate}
          lastBossIncomeTransfers={lastBossIncomeTransfers}
          lastEpicDungeonRewards={lastEpicDungeonRewards}
          // 심볼 강화 드롭다운이 만렙인 심볼을 가를 때 부른다. 시트는 `nexon/` 도 `storage/` 도 모른다.
          loadRememberedLevels={loadRememberedLevels}
          // 헥사 매트릭스 폼이 보관 조각을 가져올 캐릭터와 그 보관을 읽을 때 부른다.
          loadHexaStorages={loadHexaStorages}
          hexaStorageChecks={hexaStorageChecks}
          // 아이템 구매가 인벤토리에 보관할 메이플 ID · 월드를 찾을 때 부른다. 헥사의 기타 조각 주인과 같은 규칙이다.
          loadStoreOwnerOf={loadHexaOwnerOf}
          // 주간 보스 수입 이전의 체크 박스가 그 주 결정석 몫을 읽을 때 부른다.
          loadWeekCrystalMeso={loadWeekCrystal}
          editing={typeof sheet === 'object' ? spendViewOf(sheet) : undefined}
          onSave={typeof sheet === 'object' ? (draft) => saveRecordEdit(sheet, draft) : saveSpend}
          onDelete={typeof sheet === 'object' ? () => removeManualRecord(sheet) : undefined}
          onClose={() => setSheet(null)}
        />
      )}
      {correctingItem !== null && (
        <EnhancementCorrectionSheet
          item={correctingItem}
          dateKey={selectedDateKey}
          onClose={() => setCorrectingItem(null)}
        />
      )}
    </>
  )
}

export interface CashbookViewProps {
  period: CashbookPeriod
  fetchedAt: ComponentProps<typeof PageHeaderTitleRow>['fetchedAt']
  /** 격자 칸의 금액 */
  amounts: CalendarAmounts
  /** 고른 날의 기록. 읽는 동안은 `null` 이다 */
  dayRecords: readonly DayRecord[] | null
  /** 펼친 줄. 한 번에 하나다 */
  expandedRowKey?: string | null
  /** 머리 아래의 전폭 안내 */
  banners?: ReactNode
  /** ＋ 를 펼친 채로 시작한다 */
  dialOpen?: boolean
  onRefresh?: ComponentProps<typeof ScreenScroll>['onRefresh']
  /** 기록을 못 읽었을 때만 준다. 있으면 오류 화면을 그린다 */
  onRetry?: () => void
  onOpenTradeHistory: () => void
  onToggleRow: (key: string) => void
  onOpenRecord: (entry: DayRecord) => void
  onOpenEnhancedItem: (item: EnhancedItem) => void
  onAdd: (kind: 'income' | 'expense') => void
}

/** 값을 받아 그리기만 하는 가계부 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function CashbookView(props: CashbookViewProps): React.JSX.Element {
  const faq = useFaqSheet('cashbook')
  const { period, amounts, dayRecords } = props
  const tablet = isTabletLayout(useScreenLayout())
  const { isWeekly, selectedDateKey, todayDateKey, weeks } = period
  /**
   * 고른 날의 합계와 빈 상태 판정. 둘 다 그날 읽기에서 나온다.
   *
   * 칸 금액 표(`amounts`)를 안 보는 이유는 그것이 격자가 덮는 범위의 값이기 때문이다. 격자에서
   * 다음 달 칸을 고르면 고른 날이 그 범위 밖에 놓여, 표를 보고 서 있으면 상세가 사라진다.
   */
  const selectedTotals = dayTotalsOf(dayRecords ?? NO_RECORDS)
  /**
   * 격자 위 세 칸이 읽는 기간 합계. 격자에 넘기는 그 `weeks`·`amounts` 를 접는다. 열지도
   * 기준선용 `heatWeeks` 를 넣으면 주간 자리에 달 합계가 선다.
   */
  const periodSums = periodTotals(weeks, amounts)

  const dayColumns = dayColumnsOf([...(dayRecords ?? NO_RECORDS)])
  const incomeTotal = <DayTotalHalf label="수입" sign="+" amount={selectedTotals.incomeMeso} tone="rise" />
  const spendTotal = <DayTotalHalf label="지출" sign="−" amount={selectedTotals.expenseMeso} tone="fall" />

  // 손입력은 한 기록이 한 줄이다. 헥사 매트릭스 · 아이템 구매만 같은 캐릭터의 기록 둘 이상을 한 줄로 합치고,
  // 고칠 기록은 펼친 칸에서 고른다.
  const dayRow = (row: DayRow) =>
    row.kind === 'merged' ? (
      <MergedRecordRow
        key={mergedRowKeyOf(row)}
        row={row}
        expanded={props.expandedRowKey === mergedRowKeyOf(row)}
        onToggle={() => props.onToggleRow(mergedRowKeyOf(row))}
        onOpenRecord={props.onOpenRecord}
      />
    ) : (
      <DayRecordRow
        key={rowKeyOf(row)}
        entry={row}
        expanded={props.expandedRowKey === rowKeyOf(row)}
        onPress={() => props.onOpenRecord(row)}
        onOpenEnhancedItem={props.onOpenEnhancedItem}
      />
    )

  return (
    <View testID="screen-Cashbook" className="flex-1">
      <ScreenScroll
        onRefresh={props.onRefresh}
        header={
          // 제목과 주기 탭 둘이다. 형제 탭인 보스 수익과 같은 자리에 같은 것이 선다.
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={props.fetchedAt}
              trailing={
                // 거래 내역으로 가는 글자 버튼이 세그먼트 왼쪽에 선다. 보스 수익의 `보스 관리` 와 같은 생김새다.
                <View className="flex-row items-center gap-1">
                  <Button
                    variant="text"
                    size="sm"
                    testID="cashbook-trade-history"
                    onPress={props.onOpenTradeHistory}
                  >
                    거래 내역
                  </Button>
                  <Segment
                    size="lg" className="self-start"
                    options={PERIOD_TABS}
                    selected={isWeekly ? 'weekly' : 'monthly'}
                    onSelect={(value) => (value === 'weekly' ? period.showWeekly() : period.showMonthly())}
                    labelOf={(value) => PERIOD_TAB_LABELS[value]}
                  />
                </View>
              }
            >
              <Text className="text-lg font-bold text-text">가계부</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {/* 전폭이라 아래 `px-4` 래퍼 밖이다. today 와 같은 자리다. */}
        {props.banners}
        {/* 바닥 여백이 떠 있는 ＋ 의 몫이다. FAB 는 콘텐츠를 밀어내지 않아 여기서 갚지 않으면
            끝까지 내렸을 때 마지막 줄이 버튼 뒤로 들어간다.

            `pb-4` 를 대신한다. 그 상수가 숨돌림 16 을 이미 품고 있어(`lib/fab-metrics.ts`)
            함께 주면 바닥 여백이 두 번 붙는다. 하단바의 몫은 `ScreenScroll` 이 이미 남긴다. */}
        <View
          testID="cashbook-content"
          className="gap-4 px-4"
          style={{ paddingBottom: FAB_SPACE_PX }}
        >
          {/* 연도는 지난해일 때만 이름 앞에 붙는다. 월간은 이름이 이미 연도를 든다. */}
          <PeriodStepper
            testID="cashbook-period-nav"
            labelTestID="cashbook-period-label"
            rangeTestID="cashbook-period-range"
            yearTestID="cashbook-period-year"
            primary={period.label.primary}
            secondary={period.label.secondary}
            year={period.year}
            prev={{ label: isWeekly ? '이전 주' : '이전 달', disabled: period.isEarliest, onPress: () => period.movePeriod(-1) }}
            next={{ label: isWeekly ? '다음 주' : '다음 달', disabled: period.isLatest, onPress: () => period.movePeriod(1) }}
            jumpForward={{
              label: isWeekly ? '이번 주로 이동' : '이번 달로 이동',
              disabled: period.isLatest,
              onPress: period.goToToday,
            }}
          />

          {props.onRetry !== undefined ? (
            <ErrorState
              title="이 기간을 불러오지 못했습니다"
              description="네트워크 상태를 확인해주세요"
              action={{ label: '다시 시도', onClick: props.onRetry }}
            />
          ) : (
            <>
              {/* 합계는 이동 아래 · 격자 위다. 어느 기간인가 를 말한 줄 다음이 그 기간이 얼마인가 이고,
                  그 둘이 격자를 받친다. */}
              <PeriodSummary
                incomeMeso={periodSums.incomeMeso}
                expenseMeso={periodSums.expenseMeso}
              />

              <CalendarGrid
                weeks={weeks}
                selectedDateKey={selectedDateKey}
                todayDateKey={todayDateKey}
                amounts={amounts}
                weekdayLabels={isWeekly ? WEEKDAY_LABELS_RESET : undefined}
                // 열지도 기준은 화면이 낸다(`heatWeeks`).
                incomeMax={monthIncomeMax(period.heatWeeks, amounts)}
                earliestDateKey={period.earliestDateKey}
                onSelectDate={period.selectDate}
              />

              <View className="gap-2">
                <Text testID="cashbook-selected-day" className="px-1 text-sm font-bold text-text">
                  {formatDayLabel(selectedDateKey)}
                </Text>
                {dayRecords === null ? null : dayRecords.length === 0 ? (
                  <View testID="cashbook-empty">
                    <EmptyState
                      icon={CalendarIcon}
                      title="아직 기록이 없어요"
                      description="아래 ＋ 를 눌러 수입·지출을 적어 보세요."
                    />
                  </View>
                ) : tablet ? (
                  // 한쪽이 빈 날도 두 열이다. 열을 접으면 날을 바꿀 때마다 줄의 폭이 달라진다.
                  <View testID="cashbook-day-total" className="flex-row items-start gap-2.5">
                    <DayColumn testID="cashbook-day-income" total={incomeTotal}>
                      {dayColumns.income.rows.map(dayRow)}
                    </DayColumn>
                    <DayColumn testID="cashbook-day-spend" total={spendTotal}>
                      {dayColumns.spend.rows.map(dayRow)}
                    </DayColumn>
                  </View>
                ) : (
                  <View testID="cashbook-day-total" className="gap-1.5">
                    {/* 줄 카드와 같은 높이의 한 줄이라, 목록이 그만큼 올라와 고른 날의 줄이 스크롤 없이 더 보인다. */}
                    <View className="mb-1 flex-row gap-3 rounded-[14px] bg-surface px-3.5 py-3">
                      {incomeTotal}
                      {spendTotal}
                    </View>

                    {dayRecords.length > 0 && <View className="gap-1.5">{mergeDayRows(dayRecords).map(dayRow)}</View>}
                  </View>
                )}
              </View>
            </>
          )}
        </View>
      </ScreenScroll>

      {/* 수입이 위 · 지출이 아래다. 칸의 두 줄과 같은 순서이고 잦은 지출이 ＋ 에 더 가깝다. */}
      {props.onRetry === undefined && (
        <SpeedDial
          key={String(props.dialOpen)}
          label="기록 추가"
          defaultOpen={props.dialOpen}
          tutorialAnchor="cashbook-add"
          actions={[
            {
              key: 'income',
              label: '수입',
              description: '사냥 · 아이템 판매 등을 기록',
              accessibilityLabel: '수입 추가',
              Icon: ProfitIcon,
              tutorialAnchor: 'cashbook-income',
              onSelect: () => props.onAdd('income'),
            },
            {
              key: 'expense',
              label: '지출',
              description: '컨텐츠 · 아이템 구매 등을 기록',
              accessibilityLabel: '지출 추가',
              Icon: ShoppingCartIcon,
              onSelect: () => props.onAdd('expense'),
            },
          ]}
        />
      )}
    </View>
  )
}
