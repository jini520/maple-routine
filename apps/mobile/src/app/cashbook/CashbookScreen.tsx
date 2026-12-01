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
 * 보스 수익 탭과 같은 주가 된다. 대가로 월간 격자의 한 줄이 주간의 한 주와 다르고, 격자에 목요일
 * 경계선을 그어 그것을 드러낸다.
 *
 * 상태도 둘로 갈려 있다(`monthKey` · `weekStartKey`). 하나로 합쳐 파생시키면 두 축의 이동 단위가
 * 하나가 되어 어느 화살표를 눌러도 같은 거리를 움직인다. 모드를 오갈 때만 한 번씩 맞춘다.
 * 화살표는 보는 기간과 **고른 날을 함께** 옮긴다(주간은 그 주의 목요일, 월간은 그 달 1일).
 *
 * @see docs/features/cashbook.md 정책
 */

import { useEffect, useRef, useState } from 'react'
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
import { PeriodStepper } from '../../components/molecules/PeriodStepper/PeriodStepper'
import { Segment } from '../../components/molecules/Segment/Segment'
import { SpeedDial } from '../../components/organisms/SpeedDial/SpeedDial'
import { FAB_SPACE_PX } from '../../lib/fab-metrics'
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
import {
  formatBossProfitPeriodLabel,
  getAdjacentPeriodKey,
  isLatestPeriod,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import {
  WEEKDAY_LABELS_RESET,
  buildCalendarMonth,
  buildResetWeek,
  formatDayLabel,
  getAdjacentMonthKey,
  getCurrentMonthKey,
  monthIncomeMax,
  monthKeyOf,
  periodTotals,
  resetWeekStartOf,
} from '@maple-routine/core/lib/calendar'
import {
  apiWindowRange,
  floorMonthKey,
  floorWeekStartKey,
  historyFloorDateKey,
  monthWindow,
} from '@maple-routine/core/features/cashbook/range'
import { enhancedItemIconOf, recordIconOf } from '@maple-routine/core/features/cashbook/row-icon'
import { loadSheetAccounts, type SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import { formatMesoCompact, formatMesoSigned } from '@maple-routine/core/lib/cashbook/meso-compact'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import {
  dayTotalsOf,
  loadLastPointRate,
  loadLastHunts,
  nextLastHunts,
  loadLastBossIncomeTransfers,
  loadLastEpicDungeonRewards,
  nextLastBossIncomeTransfers,
  nextLastEpicDungeonRewards,
  loadFragmentStorage,
  loadHuntFragmentFloor,
  isFragmentShortage,
  loadHexaStorageChecks,
  loadHexaStorages,
  loadHexaOwnerOf,
  loadTrackedCharacters,
  recordIncome,
  recordIncomes,
  recordSpend,
  editIncome,
  editMesoMarketExchange,
  editSpend,
  exchangeSpendViewOf,
  removeRecord,
  recordCardOf,
  recordMesoOf,
  recordCashOf,
  isManualRecord,
  rowKeyOf,
  spendMesoOf,
  spendTileOf,
  type DayRecord,
  type DefeatedBoss,
  type EnhancedItem,
  type ManualDayRecord,
  type RecordCard,
  type SoldItem,
  type SpendSheetState,
} from '@maple-routine/core/features/cashbook/records'
import { loadWeekCrystalMeso } from '@maple-routine/core/features/cashbook/week-crystal'
import {
  mergeDayRows,
  mergedRowCardOf,
  mergedRowIconOf,
  mergedRowKeyOf,
  mergedRowMesoOf,
  type MergedDayRow,
  type SpendDayRecord,
} from '@maple-routine/core/features/cashbook/merged-rows'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { HexaStorageChecks } from '@maple-routine/core/storage/hexa-storage-checks'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import type { LastBossIncomeTransfers } from '@maple-routine/core/storage/last-boss-income-transfers'
import type { LastEpicDungeonRewards } from '@maple-routine/core/storage/last-epic-dungeon-rewards'
import { useLedgerDays } from '@maple-routine/core/features/cashbook/ledger-query'
import { loadMesoRate } from '@maple-routine/core/features/cashbook/meso-rate'
import { loadRememberedLevels } from '@maple-routine/core/features/cashbook/remembered-levels'
// 보스 수익 탭의 행이 초상을 찾는 그 함수다. 같은 보스가 두 화면에서 다른 그림이면 안 된다.
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useLedgerData } from '@maple-routine/core/features/ledger/useLedgerData'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { SETTLEMENT_BANNER_DETAIL_LEDGER } from '@maple-routine/core/features/settlement/banner-text'
import { SettlementBanner } from '../SettlementBanner'
import { IncomeSheet, type IncomeDraft } from './IncomeSheet'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { SpendSheet, type SpendDraft } from './SpendSheet'
import { useMonthDays } from './useMonthDays'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'
import { KeyLostRecordModal } from '../KeyLostRecordModal'

const NO_RECORDS: readonly DayRecord[] = []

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
 * 펼친 강화 줄. 그날 만진 장비가 **큰 금액부터** 선다.
 *
 * 결정석처럼 타일을 안 쓴다. 장비에는 초상이 없고 사용자가 여기서 보려는 것이 **어디에 썼나**
 * 라서, 이름과 금액이 한 줄에 나란히 서는 쪽이 답을 바로 준다.
 *
 * 이름 앞 그림은 판매 줄의 판처럼 못 찾으면 그림 자리 없이 이름부터 선다. 크기는 한 줄 20 · 두 줄 24 로 같은 높이의 판매 줄 · 합친 줄 칸과 같다.
 */
function EnhancedItemRows(props: {
  rowKey: string
  items: readonly EnhancedItem[]
  /** 참이면 이름 아래 줄에 성과 횟수를 둔다. 셋을 한 줄에 같은 크기로 두면 구분되지 않는다 */
  starforce: boolean
}): React.JSX.Element {
  return (
    <View
      testID={`cashbook-row-items-${props.rowKey}`}
      className={`mx-2.5 mb-2.5 ${props.starforce ? 'gap-y-2.5' : 'gap-y-1.5'} rounded-[10px] bg-card-inset px-2.5 py-2.5`}
    >
      {props.items.map((item) => {
        // 장비 표에 없는 장비는 key 가 없어 이름으로 묶였다. 그 이름이 곧 칸의 신원이다.
        const itemId = item.itemKey ?? item.targetItem
        const amount = (
          <Text className="ml-auto shrink-0 text-xs font-semibold text-fall-ink" style={TABULAR_NUMS}>
            {formatMesoSigned(item.costMeso, '−')}
          </Text>
        )
        const icon = enhancedItemIconOf(item)
        const image = icon !== null && (
          <Image
            testID={`cashbook-item-image-${itemId}`}
            source={icon}
            className={`${props.starforce ? 'h-6 w-6' : 'h-5 w-5'} shrink-0`}
            resizeMode="contain"
            aria-hidden
          />
        )
        return props.starforce ? (
          <View key={itemId} testID={`cashbook-item-row-${itemId}`} className="flex-row items-center gap-2">
            {image}
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-xs font-semibold text-text">
                {item.targetItem}
              </Text>
              <View testID={`cashbook-item-detail-${itemId}`} className="flex-row gap-2">
                {item.fromStar !== null && item.toStar !== null && (
                  <Text numberOfLines={1} className="text-11 text-text-muted" style={TABULAR_NUMS}>
                    {`${item.fromStar}성 → ${item.toStar}성`}
                  </Text>
                )}
                <Text numberOfLines={1} className="text-11 text-text-disabled" style={TABULAR_NUMS}>
                  {`${item.count}회`}
                </Text>
              </View>
            </View>
            {amount}
          </View>
        ) : (
          <View key={itemId} testID={`cashbook-item-row-${itemId}`} className="flex-row items-center gap-2">
            {image}
            <Text numberOfLines={1} className="shrink text-11 text-text-muted">
              {item.targetItem}
            </Text>
            <Text numberOfLines={1} className="shrink-0 text-11 text-text-disabled" style={TABULAR_NUMS}>
              {`${item.count}회`}
            </Text>
            {amount}
          </View>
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
}): React.JSX.Element {
  const { entry, expanded } = props
  const rowKey = rowKeyOf(entry)
  // 나가는 돈은 둘이다. 손으로 적은 지출과 강화 사용 내역. 결정석·판매는 들어오는 돈이다.
  const income = entry.kind !== 'spend' && entry.kind !== 'enhancement'
  const cash = recordCashOf(entry)
  /**
   * 펼칠 수 있는 줄은 둘이다. 결정석은 잡은 보스를, 강화는 만진 장비를 편다. 판매 줄은 둘 중
   * 어느 칸도 안 갖는 타입이라(`AutoDayRecord` 가 합집합이다) 분기를 잘못 쓰면 컴파일 단계에서
   * 걸린다.
   */
  const bosses = entry.kind === 'bossCrystal' ? entry.bosses : null
  const items = entry.kind === 'enhancement' ? entry.items : null
  const soldItems = entry.kind === 'dropSale' ? entry.items : null
  // 키가 없는 부계정의 기록은 흐리게 서고, 누르면 펴거나 고치지 않고 키 없는 기록 모달이 뜬다.
  const keyLost = entry.keyLostMapleId !== undefined
  const expandable = !keyLost && (bosses !== null || items !== null || soldItems !== null)
  const isOpen = expanded && expandable

  return (
    // 줄과 펼친 판이 테두리 없는 카드 하나다. 판이 카드 밖에 따로 붙으면 둘 사이에 다시 경계 선이 필요해진다.
    <View testID={`cashbook-row-card-${rowKey}`} className={`rounded-[14px] bg-surface${keyLost ? ' opacity-40' : ''}`}>
      <RowHeader
        rowKey={rowKey}
        card={recordCardOf(entry)}
        amountText={
          cash === null
            ? formatMesoSigned(recordMesoOf(entry), income ? '+' : '−')
            : `${cash === 0 ? '' : income ? '+' : '−'}${cash.toLocaleString()}원`
        }
        income={income}
        // 화면 글자가 아니라 줄의 신원으로 찾는다. 손입력 줄은 이름을 적으면 그것이 뜨므로
        // 보이는 글자로 찾으면 이름을 적은 줄에서만 그림이 사라진다.
        rowIcon={recordIconOf(entry)}
        // 무슨 일이 일어날지 미리 말하는 화살촉. 같은 카드 두 줄이 서로 다르게 반응하는데 그림이 같으면 그것이 고장으로 읽힌다.
        Chevron={!expandable ? ChevronRightIcon : isOpen ? ChevronUpIcon : ChevronDownIcon}
        action={keyLost ? '키가 없는 계정의 기록' : !expandable ? '고치기' : isOpen ? '접기' : '펼치기'}
        expanded={expandable ? isOpen : undefined}
        memo={isManualRecord(entry) && entry.record.memo !== undefined}
        onPress={props.onPress}
      />
      {isOpen && bosses !== null && <DefeatedBossTiles rowKey={rowKey} bosses={bosses} />}
      {isOpen && items !== null && (
        <EnhancedItemRows
          rowKey={rowKey}
          items={items}
          starforce={entry.kind === 'enhancement' && entry.category === 'starforce'}
        />
      )}
      {isOpen && soldItems !== null && <SoldItemRows rowKey={rowKey} items={soldItems} />}
    </View>
  )
}

/**
 * 헥사 매트릭스 · 아이템 구매를 캐릭터마다 합친 줄. 누르면 그 자리에서 기록마다 칸이 펼쳐지고, 칸을 누르면 그 기록의
 * 시트가 열린다. 합친 뒤에는 기록을 고칠 곳이 그 칸뿐이다.
 */
function MergedRecordRow(props: {
  row: MergedDayRow
  expanded: boolean
  onToggle: () => void
  onOpenRecord: (entry: ManualDayRecord) => void
}): React.JSX.Element {
  const { row, expanded } = props
  const rowKey = mergedRowKeyOf(row)
  return (
    <View testID={`cashbook-row-card-${rowKey}`} className="rounded-[14px] bg-surface">
      <RowHeader
        rowKey={rowKey}
        card={mergedRowCardOf(row)}
        amountText={formatMesoSigned(mergedRowMesoOf(row), '−')}
        income={false}
        rowIcon={mergedRowIconOf(row)}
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
function MergedRecordTile(props: { entry: SpendDayRecord; onPress: () => void }): React.JSX.Element {
  const { record } = props.entry
  const tile = spendTileOf(record)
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
      <Text className="shrink-0 text-xs font-semibold text-fall-ink" style={TABULAR_NUMS}>
        {formatMesoSigned(spendMesoOf(record), '−')}
      </Text>
      <View className="shrink-0">
        <ChevronRightIcon className="h-4 w-4 text-text-disabled" strokeWidth={2} aria-hidden />
      </View>
    </Pressable>
  )
}

/** 체크 박스가 부르는 그 주 결정석 몫. 모듈에 두어야 폼의 효과가 렌더마다 다시 돌지 않는다 */
function loadWeekCrystal(ocid: string, dateKey: string): Promise<number> {
  return loadWeekCrystalMeso(ocid, dateKey, new Date())
}

/** 지출 시트가 열 기록. 수입으로 저장된 메소마켓 환전도 그 시트에서 적었으므로 지출 모양으로 바꿔 연다 */
function spendViewOf(entry: ManualDayRecord): SpendRecord {
  return entry.kind === 'spend' ? entry.record : exchangeSpendViewOf(entry.record)
}

export function CashbookScreen(): React.JSX.Element {
  const faq = useFaqSheet('cashbook')
  /**
   * 렌더당 한 번만 만드는 지금. 두 번 부르면 두 시각이 기간 경계를 사이에 두고 갈려 오늘 과
   * 기간 라벨이 서로 다른 기간을 가리킬 수 있다.
   */
  const now = new Date()
  const todayDateKey = getCurrentKstDateKey(now)
  /**
   * 들어오면 주간이다. 고른 값은 기억하지 않는다. 나갔다 들어오면 다시 주간이다.
   */
  const [isWeekly, setIsWeekly] = useState(true)
  const [monthKey, setMonthKey] = useState(() => getCurrentMonthKey(now))
  const [weekStartKey, setWeekStartKey] = useState(() => resetWeekStartOf(todayDateKey))
  const [selectedDateKey, setSelectedDateKey] = useState(todayDateKey)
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
  /** 누른 흐린 기록의 메이플 ID. 키 없는 기록 모달이 이 계정을 다룬다 */
  const [keyLostMapleId, setKeyLostMapleId] = useState<string | null>(null)
  const [lastPointRate, setLastPointRate] = useState<number | null>(null)
  /** 캐릭터별 마지막 사냥. 사냥 계산기에서 캐릭터를 고르면 그 몫이 선다. */
  const [lastHunts, setLastHunts] = useState<LastHunts>({})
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

  const monthWeeks = buildCalendarMonth(monthKey)
  const weeks = isWeekly ? [buildResetWeek(weekStartKey)] : monthWeeks
  // 기준선은 두 보기가 같다. 그 달이다. 주간에서 받은 이레로 다시 내면 7칸 중 하나는 언제나
  // 최대가 되어 아무것도 안 한 주도 한 칸이 새까매진다. 걸치는 주는 목요일이 든 달을 기준으로 삼는다.
  /**
   * 열지도 기준이자 **미리 읽는 창의 한가운데**인 달. 두 보기가 같은 달을 본다. 걸치는 주는
   * 목요일이 든 달을 기준으로 삼는다.
   */
  const heatMonthKey = isWeekly ? monthKeyOf(weekStartKey) : monthKey
  const heatWeeks = isWeekly ? buildCalendarMonth(heatMonthKey) : monthWeeks
  const todayMonthKey = getCurrentMonthKey(now)

  /**
   * 데이터의 소유자는 부모 층이다. 이 화면은 **진행 상태를 구독하고 다시 불러 달라고 부탁만** 한다.
   *
   * 무엇을 다시 부를지(오늘·과거)는 그쪽이 정한다. 회차가 쓴 기록은 표의 판을 올리고, 그 표를 읽는 쿼리가
   * 무효화되어 아래 달 읽기가 스스로 다시 읽는다.
   */
  const ledger = useLedgerData()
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
   * 자정을 넘긴 렌더. **오늘을 보고 있었으면** 고른 날을 새 오늘로 옮기고, 보던 주가 그 오늘의 주였으면 주도 옮긴다.
   *
   * 다른 날을 골라 두었으면 아무것도 안 옮긴다. 지난 기록을 보던 자리를 자정이 빼앗으면 안 되고, 주만 옮기면 고른 날이
   * 격자 밖에 남는다.
   */
  const previousTodayKey = useRef(todayDateKey)
  useEffect(() => {
    const before = previousTodayKey.current
    if (before === todayDateKey) return
    previousTodayKey.current = todayDateKey
    if (selectedDateKey !== before) return
    setSelectedDateKey(todayDateKey)
    if (weekStartKey === resetWeekStartOf(before)) setWeekStartKey(resetWeekStartOf(todayDateKey))
  }, [todayDateKey, selectedDateKey, weekStartKey])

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
    void loadHexaStorageChecks().then(setHexaStorageChecks)
    void loadLastBossIncomeTransfers().then(setLastBossIncomeTransfers)
    void loadLastEpicDungeonRewards().then(setLastEpicDungeonRewards)
    void loadTrackedCharacters().then(setCharacters)
    void loadSheetAccounts().then(setAccounts, () => undefined)
  }, [])

  /**
   * 저장 둘. 던지면 다시 던진다.
   *
   * 삼키면 시트가 닫히고, 닫힌 뒤에는 친 것이 사라져 화면에 적혔다 와 구분되지 않는 그림만
   * 남는다. 토스트는 여기서 띄우고(저장소 실패는 화면의 몫이다) 자리를 지키는 일은 시트가 한다.
   *
   * 저장 뒤 다시 읽지 않는다. 쓰기가 표의 판을 올리면 그 표를 읽는 쿼리가 무효화된다.
   */
  async function saveIncome(draft: IncomeDraft): Promise<void> {
    try {
      await recordIncome(draft, new Date())
    } catch (error) {
      useToastStore.getState().showError('수입을 적지 못했습니다')
      throw error
    }
    // 방금 적은 사냥이 그 캐릭터의 다음 기본값이다. 다시 읽지 않고 저장과 같은 규칙으로 든다.
    setLastHunts((current) => nextLastHunts(draft, current))
  }

  async function saveIncomes(drafts: readonly IncomeDraft[]): Promise<void> {
    try {
      await recordIncomes(drafts, new Date())
    } catch (error) {
      useToastStore.getState().showError('수입을 적지 못했습니다')
      throw error
    }
  }

  async function saveSpend(draft: SpendDraft, sheet: SpendSheetState = {}): Promise<void> {
    try {
      await recordSpend(draft, new Date(), sheet)
    } catch (error) {
      useToastStore.getState().showError('지출을 적지 못했습니다')
      throw error
    }
    // 시세는 방금 저장한 값이 다음 기본값이다. 다시 읽지 않고 그대로 든다.
    if (draft.pointPer100mMeso !== null) setLastPointRate(draft.pointPer100mMeso)
    // 헥사 체크도 같다. 다음 새 헥사 폼이 이 상태로 열린다.
    const hexa = draft.hexa
    if (hexa !== null) setHexaStorageChecks({ useStorage: hexa.useStorage, storageAsSpend: hexa.storageAsSpend })
    // 수입 이전 · 에픽던전도 저장과 같은 규칙으로 든다.
    setLastBossIncomeTransfers((current) => nextLastBossIncomeTransfers(draft, sheet, current))
    setLastEpicDungeonRewards((current) => nextLastEpicDungeonRewards(draft, current))
  }

  /**
   * 고치기. `id` 와 `recordedAt` 을 그대로 얹는다. 시트는 그 둘을 모르므로(초안만 만든다)
   * 여기서 원본과 합쳐야 고친 시각이 적은 시각을 덮지 않는다.
   */
  async function saveEdit(entry: ManualDayRecord, draft: IncomeDraft | SpendDraft): Promise<void> {
    try {
      // 메소마켓 환전 수수료는 금액의 부호로 지출 · 수입을 다시 고른다. 원본이 수입이어도 지출 시트에서 고친다.
      if ('exchange' in draft && draft.exchange !== undefined) {
        await editMesoMarketExchange(entry, draft as SpendDraft)
      } else if (entry.kind === 'spend') {
        // 메소마켓 수수료율도 원본의 것을 얹는다. 시트는 요율을 모르고, 적힌 요율은 고쳐도 그대로다.
        await editSpend({
          ...(draft as SpendDraft),
          id: entry.record.id,
          recordedAt: entry.record.recordedAt,
          mesoMarketFeePercent: entry.record.mesoMarketFeePercent,
        })
      } else {
        await editIncome({ ...(draft as IncomeDraft), id: entry.record.id, recordedAt: entry.record.recordedAt })
      }
    } catch (error) {
      // 사냥 기록의 조각을 정산 · 헥사 강화가 가져갔으면 다시 저장해도 막힌다. 그 기록을 먼저 고쳐야 해서 까닭을 말한다.
      const blocked = entry.kind === 'income' && entry.record.category === 'hunting' && isFragmentShortage(error)
      useToastStore.getState().showError(blocked ? '조각을 사용한 기록이 있어 고칠 수 없습니다' : '기록을 고치지 못했습니다')
      throw error
    }
  }

  async function deleteEntry(entry: ManualDayRecord): Promise<void> {
    try {
      await removeRecord(entry)
    } catch (error) {
      const blocked = entry.kind === 'income' && entry.record.category === 'hunting' && isFragmentShortage(error)
      useToastStore.getState().showError(blocked ? '조각을 사용한 기록이 있어 지울 수 없습니다' : '기록을 지우지 못했습니다')
      throw error
    }
  }

  /**
   * 줄을 누르면. 손입력은 시트, 자동은 보스 수익 탭이다.
   *
   * 자동 줄을 여기서 고치게 하면 두 곳에서 고칠 수 있게 되어 어느 쪽이 참인지 사라진다.
   * 삭제도 없다. 여기서 지워도 원천이 그대로라 다음에 읽으면 되살아난다.
   */
  function openRecord(entry: DayRecord): void {
    if (entry.keyLostMapleId !== undefined) {
      setKeyLostMapleId(entry.keyLostMapleId)
      return
    }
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

  // 앞뒤 달로 채운 칸을 누르면 **보는 달도 따라간다**. 아니면 고른 날이 격자 밖에 있게 된다.
  // 주간에는 그런 칸이 없으므로(이레가 전부 그 주다) 주는 그대로 둔다.
  function selectDate(dateKey: string): void {
    setSelectedDateKey(dateKey)
    // 펼친 판은 그 날의 것이다. 줄의 신원이 날짜를 안 들어 여기서 접지 않으면 다른 날의 줄이
    // 펼쳐진 채로 남는다.
    setExpandedRowKey(null)
    /**
     * 달 동기화는 이번 달까지만. 월간 격자의 꼬리 칸은 다음 달 날짜라 그냥 맞추면 한 번의 탭이
     * 화살표가 막은 곳에 도착한다.
     *
     * 막는 것은 보는 기간이지 고른 날이 아니다. 미래의 날에도 적을 수 있어야 하므로 고른 날은
     * 그대로 바뀌고 격자만 남는다. `<=` 라 이번 달은 든다.
     */
    /**
     * 양쪽에 천장과 바닥이 있다. 격자는 앞뒤 달 날짜로 빈칸을 채우므로, 안 막으면 **한 번의
     * 탭이 화살표가 막은 곳에 도착한다**(3월 격자의 앞 칸은 2월 날짜다).
     */
    const nextMonthOfDay = monthKeyOf(dateKey)
    if (
      !isWeekly &&
      nextMonthOfDay <= getCurrentMonthKey(now) &&
      nextMonthOfDay >= floorMonthKey(todayMonthKey)
    ) {
      setMonthKey(nextMonthOfDay)
    }
  }

  /**
   * `거래로 이동` 으로 온 기록. 손입력의 수정 시트는 위에서 받은 렌더에 열었고, 드롭은 가격 입력 카드를 바로 연다. 그 날짜가 든
   * 기간으로 옮겨 날짜를 고르는 일은 거래 내역이 빠지는 전환이 끝난 뒤에 한다. 기간을 옮기면 조회 회차와 달 읽기가 시작되는데,
   * 전환 · 시트가 열리는 때와 겹치면 둘 다 느려진다. 시트는 그 기록의 날짜로 열려 달 데이터가 없어도 된다. 날짜는 조회 한도
   * 안이다. 거래 내역이 가계부 시트와 같은 범위에서만 기록을 읽기 때문이다.
   *
   * `selectDate` 를 부르므로 그 선언 뒤에 둔다.
   */
  useEffect(() => {
    if (tradeTarget === undefined) return
    navigation.setParams({ trade: undefined })
    // 전환 이벤트가 오지 않는 이동(이미 가계부가 보이던 때)에도 옮기도록 시간 제한을 둔다. 전환은 0.35초쯤이다.
    runAfterTransition(() => {
      if (isWeekly) setWeekStartKey(resetWeekStartOf(tradeTarget.dateKey))
      selectDate(tradeTarget.dateKey)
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

  function showWeekly(): void {
    setWeekStartKey(resetWeekStartOf(selectedDateKey))
    setIsWeekly(true)
  }

  function showMonthly(): void {
    setMonthKey(monthKeyOf(weekStartKey))
    setIsWeekly(false)
  }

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
  const dayLoading = cachedDayRecords === null && outsideDayRecords === null
  /** 그릴 그날 목록. 창 안이면 달 읽기에서, 밖이면 따로 읽은 것에서 나온다. */
  const dayRecords = cachedDayRecords ?? outsideDayRecords ?? NO_RECORDS
  /**
   * 고른 날의 합계와 빈 상태 판정. 둘 다 그날 읽기에서 나온다.
   *
   * 칸 금액 표(`amounts`)를 안 보는 이유는 그것이 격자가 덮는 범위의 값이기 때문이다. 격자에서
   * 다음 달 칸을 고르면 고른 날이 그 범위 밖에 놓여, 표를 보고 서 있으면 상세가 사라진다.
   */
  const selectedTotals = dayTotalsOf(dayRecords)
  /**
   * 격자 위 세 칸이 읽는 기간 합계. 격자에 넘기는 그 `weeks`·`amounts` 를 접는다. 열지도
   * 기준선용 `heatWeeks` 를 넣으면 주간 자리에 달 합계가 선다.
   */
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
  const shownAmounts = monthDays.amounts
  const periodSums = periodTotals(weeks, shownAmounts)
  const periodLabel = isWeekly
    ? formatBossProfitPeriodLabel('weekly', weekStartKey, now)
    : formatBossProfitPeriodLabel('monthly', monthKey, now)

  /**
   * 앞으로 갈 자리가 없는지. 지금 보는 것이 이번 주·이번 달이면 다음이 미래다.
   *
   * 판정은 보스 수익 탭이 쓰는 `isLatestPeriod` 그대로다. 두 축의 `periodKey` 가 이미 그쪽과
   * 같은 모양이라(주간은 목요일 날짜, 월간은 `YYYY-MM`) 같은 그룹의 두 하위가 한 경계를 갖는다.
   */
  const isLatest = isLatestPeriod(isWeekly ? 'weekly' : 'monthly', isWeekly ? weekStartKey : monthKey, now)

  /**
   * 뒤로 갈 자리가 없는지. **조회 한도**가 바닥이다(사용자 지정).
   *
   * 그 아래에 기기 DB 의 기록이 남아 있어도 안 간다. 한도 아래는 새로 받을 길이 없어 반쪽만
   * 채워진 달이 되고, 화면이 그것을 그 달의 전부처럼 말하게 된다.
   *
   * **주간이 월간보다 며칠 더 간다.** 월간의 바닥이 3월이어도 주간은 2월 27일에 시작하는 그 한
   * 주까지 간다. 그 주가 3월 1일을 들고 있어서다.
   */
  const isEarliest = isWeekly
    ? weekStartKey <= floorWeekStartKey(todayMonthKey)
    : monthKey <= floorMonthKey(todayMonthKey)

  /**
   * 기간 위에 작게 서는 연도. **올해가 아닐 때만**이고 **주간에만** 뜬다.
   *
   * 주간 라벨은 두 줄이 다 연도를 안 든다(`8월 1주차` · `8월 6일 ~ 8월 12일`). 해를 넘겨
   * 거슬러 올라가면 어느 해의 8월인지가 화면에서 사라진다. 월간은 두 줄이 이미 `2025년 12월`
   * 이라 여기서 또 적으면 같은 말이 두 번 선다.
   *
   * 걸치는 주는 **시작일(목요일)의 해**다. `12월 30일 ~ 1월 5일` 위에 `2025` 가 선다.
   */
  const periodYear =
    isWeekly && weekStartKey.slice(0, 4) !== todayDateKey.slice(0, 4)
      ? weekStartKey.slice(0, 4)
      : null

  /**
   * 겹화살표 버튼. **보는 기간과 고른 날을 함께** 오늘로 옮긴다.
   *
   * 화살표가 한 칸씩만 옮기므로 조회 한도(18개월)의 바닥에서 이번 달로 돌아오려면 열여덟 번,
   * 주간이면 일흔여덟 번을 눌러야 했다.
   */
  function goToToday(): void {
    setExpandedRowKey(null)
    setSelectedDateKey(todayDateKey)
    if (isWeekly) {
      setWeekStartKey(resetWeekStartOf(todayDateKey))
      return
    }
    setMonthKey(todayMonthKey)
  }

  /**
   * 화살표. **보는 기간과 고른 날을 함께** 옮긴다.
   *
   * 고른 날을 두고 오면 격자는 6월인데 아래 상세는 8월 23일이 서서, 한 화면의 두 구역이 서로
   * 다른 때를 말한다.
   *
   * **진행을 안 세운다.** 창의 다섯 달을 미리 들고 있어 옮기면 곧장 그려진다. 아직 안 받아 둔
   * 달로 갈 때만 층의 진짜 진행이 선다.
   */
  function movePeriod(delta: -1 | 1): void {
    // 펼침의 신원이 날짜를 안 들고 있어(`bossCrystal:{ocid}`) 여기서 안 접으면 다른 날의 줄이
    // 펼쳐진 채로 남는다.
    setExpandedRowKey(null)
    if (isWeekly) {
      const nextWeekStart = getAdjacentPeriodKey('weekly', weekStartKey, delta < 0 ? 'prev' : 'next')
      setWeekStartKey(nextWeekStart)
      // 리셋 주의 시작일이 곧 그 주의 목요일이라 요일을 따로 안 센다.
      setSelectedDateKey(nextWeekStart)
      return
    }
    const nextMonthKey = getAdjacentMonthKey(monthKey, delta)
    setMonthKey(nextMonthKey)
    setSelectedDateKey(`${nextMonthKey}-01`)
  }

  return (
    <View testID="screen-Cashbook" className="flex-1">
      <ScreenScroll
        // 색만 테마에서 넘기고 컨트롤은 셸이 그대로 받는다.
        onRefresh={() => ledger.reload(['live', 'window', 'enhancement'])}
        header={
          // 제목과 주기 탭 둘이다. 형제 탭인 보스 수익과 같은 자리에 같은 것이 선다.
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={fetchedAt}
              trailing={
                // 거래 내역으로 가는 글자 버튼이 세그먼트 왼쪽에 선다. 보스 수익의 `보스 관리` 와 같은 생김새다.
                <View className="flex-row items-center gap-1">
                  <Button
                    variant="text"
                    size="sm"
                    testID="cashbook-trade-history"
                    onPress={() => {
                      tapFeedback()
                      navigation.navigate('TradeHistory')
                    }}
                  >
                    거래 내역
                  </Button>
                  <Segment
                    size="lg" className="self-start"
                    options={PERIOD_TABS}
                    selected={isWeekly ? 'weekly' : 'monthly'}
                    onSelect={(value) => (value === 'weekly' ? showWeekly() : showMonthly())}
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
        {/* 결산 줄은 전폭이라 아래 `px-4` 래퍼 밖이다. today 와 같은 자리다. 이 화면은 처치 날짜가 있는
            기록만 읽어 결산 중에는 오늘 잡은 보스가 빠지는데, 그 말을 이 줄이 한다. */}
        <SettlementBanner testID="cashbook-settlement-banner" detail={SETTLEMENT_BANNER_DETAIL_LEDGER} />
        {/* 사냥 계산기의 메소 획득량은 시트 안에서 실패하지만 점검은 이 화면의 머리글 아래에서 알린다. */}
        <NexonMaintenanceBanner testID="cashbook-maintenance-banner" />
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
            primary={periodLabel.primary}
            secondary={periodLabel.secondary}
            year={periodYear}
            prev={{ label: isWeekly ? '이전 주' : '이전 달', disabled: isEarliest, onPress: () => movePeriod(-1) }}
            next={{ label: isWeekly ? '다음 주' : '다음 달', disabled: isLatest, onPress: () => movePeriod(1) }}
            jumpForward={{
              label: isWeekly ? '이번 주로 이동' : '이번 달로 이동',
              disabled: isLatest,
              onPress: goToToday,
            }}
          />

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
            amounts={shownAmounts}
            weekdayLabels={isWeekly ? WEEKDAY_LABELS_RESET : undefined}
            // 열지도 기준은 화면이 낸다(`heatWeeks`).
            incomeMax={monthIncomeMax(heatWeeks, shownAmounts)}
            onSelectDate={selectDate}
          />

          <View className="gap-2">
            <Text testID="cashbook-selected-day" className="px-1 text-sm font-bold text-text">
              {formatDayLabel(selectedDateKey)}
            </Text>
            {dayLoading ? null : dayRecords.length === 0 ? (
              <View testID="cashbook-empty">
                <EmptyState
                  icon={CalendarIcon}
                  title="아직 기록이 없어요"
                  description="아래 ＋ 를 눌러 수입·지출을 적어 보세요."
                />
              </View>
            ) : (
              <View testID="cashbook-day-total" className="gap-1.5">
                {/* 줄 카드와 같은 높이의 한 줄이라, 목록이 그만큼 올라와 고른 날의 줄이 스크롤 없이 더 보인다. */}
                <View className="mb-1 flex-row gap-3 rounded-[14px] bg-surface px-3.5 py-3">
                  <DayTotalHalf label="수입" sign="+" amount={selectedTotals.incomeMeso} tone="rise" />
                  <DayTotalHalf label="지출" sign="−" amount={selectedTotals.expenseMeso} tone="fall" />
                </View>

                {dayRecords.length > 0 && (
                  // 손입력은 한 기록이 한 줄이다. 헥사 매트릭스 · 아이템 구매만 같은 캐릭터의 기록 둘 이상을 한 줄로 합치고,
                  // 고칠 기록은 펼친 칸에서 고른다.
                  <View className="gap-1.5">
                    {mergeDayRows(dayRecords).map((row) =>
                      row.kind === 'merged' ? (
                        <MergedRecordRow
                          key={mergedRowKeyOf(row)}
                          row={row}
                          expanded={expandedRowKey === mergedRowKeyOf(row)}
                          onToggle={() => toggleRow(mergedRowKeyOf(row))}
                          onOpenRecord={openRecord}
                        />
                      ) : (
                        <DayRecordRow
                          key={rowKeyOf(row)}
                          entry={row}
                          expanded={expandedRowKey === rowKeyOf(row)}
                          onPress={() => openRecord(row)}
                        />
                      ),
                    )}
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </ScreenScroll>

      {/* 수입이 위 · 지출이 아래다. 칸의 두 줄과 같은 순서이고 잦은 지출이 ＋ 에 더 가깝다. */}
      <SpeedDial
        label="기록 추가"
        actions={[
          {
            key: 'income',
            label: '수입',
            description: '사냥 · 아이템 판매 등을 기록',
            accessibilityLabel: '수입 추가',
            Icon: ProfitIcon,
            onSelect: () => {
              setStartCategory(undefined)
              setSheet('income')
            },
          },
          {
            key: 'expense',
            label: '지출',
            description: '컨텐츠 · 아이템 구매 등을 기록',
            accessibilityLabel: '지출 추가',
            Icon: ShoppingCartIcon,
            onSelect: () => setSheet('expense'),
          },
        ]}
      />

      {/* 시트는 조건부 마운트다. 마운트가 곧 열림이고 `onClose` 로 언마운트한다. */}
      {(sheet === 'income' || (typeof sheet === 'object' && sheet?.kind === 'income' && sheet.record.exchange === undefined)) && (
        // 고치는 것이면 그 기록의 날짜로 연다. 고른 날이 아니다(둘은 지금 같지만 목록이
        // 여러 날을 걸치게 되는 날 갈린다).
        <IncomeSheet
          characters={characters}
          accounts={accounts}
          lastPointRate={lastPointRate}
          lastHunts={lastHunts}
          // 캐릭터의 메소 획득량. 시트는 `nexon/` 도 `storage/` 도 모른다.
          loadMesoRate={loadMesoRate}
          loadFragmentStorage={loadFragmentStorage}
          loadHuntFragmentFloor={loadHuntFragmentFloor}
          dateKey={typeof sheet === 'object' ? sheet.record.earnedOn : selectedDateKey}
          todayDateKey={todayDateKey}
          earliestDateKey={historyFloorDateKey(todayDateKey)}
          editing={typeof sheet === 'object' ? sheet.record : undefined}
          startCategory={startCategory}
          onSave={
            typeof sheet === 'object' ? (draft) => saveEdit(sheet, draft) : saveIncome
          }
          onSaveMany={saveIncomes}
          onDelete={typeof sheet === 'object' ? () => deleteEntry(sheet) : undefined}
          onClose={() => setSheet(null)}
        />
      )}
      {(sheet === 'expense' ||
        (typeof sheet === 'object' && (sheet?.kind === 'spend' || sheet?.record.exchange !== undefined))) && (
        <SpendSheet
          characters={characters}
          accounts={accounts}
          dateKey={typeof sheet === 'object' ? spendViewOf(sheet).spentOn : selectedDateKey}
          todayDateKey={todayDateKey}
          earliestDateKey={historyFloorDateKey(todayDateKey)}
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
          onSave={typeof sheet === 'object' ? (draft) => saveEdit(sheet, draft) : saveSpend}
          onDelete={typeof sheet === 'object' ? () => deleteEntry(sheet) : undefined}
          onClose={() => setSheet(null)}
        />
      )}
      {keyLostMapleId !== null && <KeyLostRecordModal mapleId={keyLostMapleId} onClose={() => setKeyLostMapleId(null)} />}
    </View>
  )
}
