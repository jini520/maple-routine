/**
 * 화면 캔버스의 `App/가계부` 페이지. 가계부의 부품 · 시트 · 화면 · 상태와 거래 내역의 부품 · 시트 · 화면 · 상태다. 11월 26일 기록은 데모
 * 캐릭터가 그날 잡은 보스와 Figma 가계부의 손입력 기록이고, 다른 날의 칸 금액은 Figma 월간 화면의 값이다. 거래 내역은 같은 기록에 Figma 거래
 * 내역의 지난 날 거래를 더해 그린다
 */
import type { ReactNode } from 'react'

import { CASHBOOK_FAILURES } from '@maple-routine/core/features/cashbook/copy'
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { dayTotalsOf, rowKeyOf, type DayRecord, type EnhancementDayRecord } from '@maple-routine/core/features/cashbook/records'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { ToastItem } from '@maple-routine/core/features/toast/store'
import type { TradeHistoryData } from '@maple-routine/core/features/trade-history/load'
import { defaultTradePeriod, tradeDateLabel, tradeOwnerOptionsOf, tradeRowsOf, type TradeFilter, type TradeRow } from '@maple-routine/core/features/trade-history/rows'
import { formatDayLabel, resetWeekStartOf, type CalendarAmounts } from '@maple-routine/core/lib/calendar'
import type { IncomeRecord } from '@maple-routine/core/storage/income'

import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import {
  DEMO_CHARACTERS,
  DEMO_MAPLE_ID,
  DEMO_MVP_GRADE,
  DEMO_SECOND_MAPLE_ID,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  SENA,
} from '../demo'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { ToastStack } from '../parts/organisms/Toast'
import { CashbookScreen, DayRecordRow, DayTotal, PeriodSummary, type CashbookScene } from '../screens/cashbook/CashbookScreen'
import type { SheetCharacter } from '../screens/cashbook/income/form-shared'
import { IncomeSheet } from '../screens/cashbook/IncomeSheet'
import { EnhancementCorrectionSheet } from '../screens/cashbook/EnhancementCorrectionSheet'
import { SpendSheet } from '../screens/cashbook/SpendSheet'
import { TradeDetailSheet } from '../screens/trade-history/TradeDetailSheet'
import { TradeDayHeader, TradeFilterCard, TradeHistoryScreen, TradeRowCard, type TradeHistoryScene } from '../screens/trade-history/TradeHistoryScreen'
import { ScrollAt, StackScreen, TabScreen, type ScrollPosition } from './frame'
import { BUFF_SPEND, CORE_HUNT, crystalOf, FAITH_SOLD, HANDS_HUNT, HUNT, incomeOf, ITEM_SALE, KANG_EUNHO_DROP_SALE, LEDGER_DAYS, LEDGER_NOW, LIFE_SOLD, MANUAL_RECORDS, soldDropOf, spendOf, TODAY, TODAY_RECORDS } from './ledger'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'

/** 머리 아래 `기준` 줄의 시각 */
const FETCHED_AT = '2026-11-26T12:34:56'
/** 그날 기록이 없는 날 */
const EMPTY_DAY = '2026-11-27'

function noop(): void {}

/** 칸 금액. 11월 칸은 장부의 기록에서 낸다 */
const AMOUNTS: CalendarAmounts = Object.fromEntries(Object.entries(LEDGER_DAYS).filter(([dateKey]) => dateKey.startsWith('2026-11-')).map(([dateKey, records]) => [dateKey, dayTotalsOf(records)]))

const WEEKLY: CashbookScene = { tab: 'weekly', selectedDateKey: TODAY, amounts: AMOUNTS, dayRecords: TODAY_RECORDS, expandedRowKey: null }
const MONTHLY: CashbookScene = { ...WEEKLY, tab: 'monthly' }

/** 기록 시작일 장면의 시작일. 화요일이라 시작 주 목요일은 11월 19일이다 */
const START = '2026-11-24'
const START_WEEK = resetWeekStartOf(START)

/** 그날 보이는 기록. 시작 주 목요일 앞은 없고, 시작일 앞은 넥슨에서 받은 보스 결정석 · 드롭 판매만 선다 */
function visibleOn(dateKey: string, records: readonly DayRecord[]): readonly DayRecord[] {
  if (dateKey < START_WEEK) return []
  if (dateKey < START) return records.filter((record) => record.kind === 'bossCrystal' || record.kind === 'dropSale')
  return records
}

const START_AMOUNTS: CalendarAmounts = Object.fromEntries(
  Object.entries(LEDGER_DAYS)
    .filter(([dateKey]) => dateKey.startsWith('2026-11-'))
    .map(([dateKey, records]) => [dateKey, dayTotalsOf(visibleOn(dateKey, records))]),
)

/** 시작 주 목요일과 시작일 사이에서 보스 기록이 있는 날 */
const BOSS_ONLY_DAY =
  ['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'].find((dateKey) => visibleOn(dateKey, LEDGER_DAYS[dateKey] ?? []).length > 0) ??
  '2026-11-20'

const START_MONTHLY: CashbookScene = { ...MONTHLY, amounts: START_AMOUNTS, startDateKey: START }
const START_WEEKLY: CashbookScene = {
  ...START_MONTHLY,
  tab: 'weekly',
  selectedDateKey: BOSS_ONLY_DAY,
  dayRecords: visibleOn(BOSS_ONLY_DAY, LEDGER_DAYS[BOSS_ONLY_DAY] ?? []),
}

/** 장면의 시각 상자. 오늘 · 기간 이름 · 결정석 가격 기간이 화면의 지금으로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={LEDGER_NOW}>{children}</SceneClockContext.Provider>
}

/** 가계부 탭 화면 한 장. `overlay` 는 하단 바까지 덮는 시트다 */
function cashbookScene(name: string, scene: CashbookScene, position: ScrollPosition = 'top', overlay?: ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Cashbook" overlay={overlay}>
          <ScrollAt position={position}>
            <CashbookScreen scene={scene} fetchedAt={FETCHED_AT} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 펼친 줄을 머리 바로 아래에 세우는 스크롤. 고른 날 이름이 화면 위에서 이만큼 떨어진다 */
const EXPANDED_POSITION: ScrollPosition = { testID: 'cashbook-selected-day', offset: 24 }

/** 부품 하나의 칸. 장면의 시각 상자 안에 그린다 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

const KANG_EUNHO_CRYSTAL = crystalOf(KANG_EUNHO)

/** 대리강화로 낸 금액으로 보정한 장비. 앱이 매긴 금액이 82.1억이고 낸 금액이 51억이다 */
const CORRECTED_CAPE = {
  totalId: 'b4c1e8a2-6f3d-4e97-a5b0-2d7c9e1f4a63',
  itemKey: 'eternel_thief_cape',
  targetItem: '에테르넬 시프케이프',
  count: 87,
  costMeso: 5_100_000_000,
  apiCostMeso: 8_214_500_000,
  corrected: true,
  fromStar: 17,
  toStar: 22,
} as const

/** 강은호의 그날 스타포스. 장비 셋 가운데 시프케이프 하나를 보정했다 */
const KANG_EUNHO_STARFORCE: EnhancementDayRecord = {
  kind: 'enhancement',
  category: 'starforce',
  ocid: KANG_EUNHO.ocid,
  characterName: KANG_EUNHO.name,
  payoutMeso: 7_515_000_000,
  count: 132,
  items: [
    CORRECTED_CAPE,
    { totalId: '7e2a9c41-0b5d-4f38-9a16-c3d8e5f2b047', itemKey: 'dreamy_belt', targetItem: '몽환의 벨트', count: 14, costMeso: 1_432_000_000, apiCostMeso: 1_432_000_000, corrected: false, fromStar: 21, toStar: 22 },
    { totalId: 'd9f3b6e0-2c47-4a81-8e5d-f1a07c3b9e26', itemKey: 'giant_terror', targetItem: '거대한 공포', count: 31, costMeso: 983_000_000, apiCostMeso: 983_000_000, corrected: false, fromStar: 18, toStar: 21 },
  ],
}

const PARTS_ITEMS: readonly PartItem[] = [
  part('PeriodSummary', 358, 76, () => <PeriodSummary {...dayTotalsOf(TODAY_RECORDS)} />),
  part('DayTotal', 358, 48, () => <DayTotal {...dayTotalsOf(TODAY_RECORDS)} />),
  part('DayRecordRow · 결정석', 358, 58, () => <DayRecordRow entry={KANG_EUNHO_CRYSTAL} expanded={false} />),
  part('DayRecordRow · 결정석 · 펼침', 358, 216, () => <DayRecordRow entry={KANG_EUNHO_CRYSTAL} expanded />),
  part('DayRecordRow · 드롭 판매 · 펼침', 358, 128, () => <DayRecordRow entry={KANG_EUNHO_DROP_SALE} expanded />),
  part('DayRecordRow · 강화 · 펼침', 358, 226, () => <DayRecordRow entry={KANG_EUNHO_STARFORCE} expanded />),
  part('DayRecordRow · 지출', 358, 58, () => <DayRecordRow entry={BUFF_SPEND} expanded={false} />),
  part('DayRecordRow · 수입', 358, 58, () => <DayRecordRow entry={HUNT} expanded={false} />),
  part('DayRecordRow · 수입 · 핸즈', 358, 58, () => <DayRecordRow entry={HANDS_HUNT} expanded={false} />),
]

/** 입력 시트가 고르는 캐릭터. 데모 캐릭터 전부다 */
const SHEET_CHARACTERS: readonly SheetCharacter[] = DEMO_CHARACTERS.map(({ ocid, name, level, worldKey }) => ({ ocid, name, level, worldKey }))

/** 수입 기록 시트. `category` 는 분류 고르기, `hunt` · `coreHunt` · `handsHunt` · `itemSale` 은 그 기록을 고치는 시트다. 탭 화면의 `overlay` 와 창 · 시트 칸이 함께 쓴다 */
function incomeSheet(state: 'category' | 'hunt' | 'coreHunt' | 'handsHunt' | 'itemSale', waiting?: 'save' | 'remove'): ReactNode {
  const editing = { category: undefined, hunt: HUNT.record, coreHunt: CORE_HUNT.record, handsHunt: HANDS_HUNT.record, itemSale: ITEM_SALE.record }[state]
  return <IncomeSheet dateKey={TODAY} characters={SHEET_CHARACTERS} editing={editing} mvpGrade={DEMO_MVP_GRADE} waiting={waiting} onClose={noop} />
}

/** 서버가 고친 기록을 받지 않았을 때의 토스트. 닫을 때까지 남는다 */
const EDIT_FAILED: ToastItem = { id: 'cashbook-edit-failed', variant: 'error', message: CASHBOOK_FAILURES.edit, duration: null }

/** 새로 적는 사냥 기록. 칸마다 폼의 처음 값이다. 강은호(299)가 고른 채이고 계산기는 메획 149 를 읽었다 */
const NEW_HUNT_BASE = { id: '9d4b2e6a-0c81-4f37-b5e2-8a1c6d3f9e07', earnedOn: TODAY, category: 'hunting', recordedAt: '2026-11-26T12:00:00.000Z', saleFeeAuto: true } as const
const NEW_HUNTS: Record<'간편 입력' | '핸즈' | '직접 입력', IncomeRecord> = {
  '간편 입력': incomeOf(KANG_EUNHO, NEW_HUNT_BASE).record,
  핸즈: incomeOf(KANG_EUNHO, { ...NEW_HUNT_BASE, hunt: { mode: 'hands', characterLevel: KANG_EUNHO.level, hours: 1, mesoRate: 149, fragments: 52, fragmentPrice: null } }).record,
  '직접 입력': incomeOf(KANG_EUNHO, { ...NEW_HUNT_BASE, hunt: { mode: 'manual', typedMeso: 258_000_000, sojae: 4, fragments: 52, fragmentPrice: null } }).record,
}

/** 새 사냥 기록 시트. 칸 판 첫 줄의 `입력 방식` 이 고른 칸의 폼이다 */
function newHuntSheet(mode: '간편 입력' | '핸즈' | '직접 입력'): ReactNode {
  return (
    <IncomeSheet
      dateKey={TODAY}
      characters={SHEET_CHARACTERS}
      mvpGrade={DEMO_MVP_GRADE}
      newHunt={{ mode, record: NEW_HUNTS[mode], mesoRate: 149 }}
      onClose={noop}
    />
  )
}

function FaqOf(): React.JSX.Element | null {
  const faq = useFaqSheet('cashbook')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 · 창 하나의 칸. 기기 폭에 시트 높이와 아래 여백 10 을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

/** 시트 칸의 높이는 브라우저에 그린 시트 높이에 아래 여백 10 을 더한 값이다 */
const LAYER_ITEMS: readonly PartItem[] = [
  layer('IncomeSheet · 추가 · 분류', 213, () => incomeSheet('category')),
  layer('IncomeSheet · 고치기 · 사냥', 503, () => incomeSheet('hunt')),
  layer('IncomeSheet · 고치기 · 사냥 · 코어가 나오는 지역', 503, () => incomeSheet('coreHunt')),
  layer('IncomeSheet · 고치기 · 사냥 · 핸즈', 477, () => incomeSheet('handsHunt')),
  layer('IncomeSheet · 추가 · 사냥 · 간편 입력', 716, () => newHuntSheet('간편 입력')),
  layer('IncomeSheet · 추가 · 사냥 · 핸즈', 492, () => newHuntSheet('핸즈')),
  layer('IncomeSheet · 추가 · 사냥 · 직접 입력', 518, () => newHuntSheet('직접 입력')),
  layer('IncomeSheet · 고치기 · 아이템 판매', 485, () => incomeSheet('itemSale')),
  layer('SpendSheet · 추가 · 분류', 381, () => <SpendSheet onClose={noop} />),
  layer('EnhancementCorrectionSheet · 처음', 350, () => (
    <EnhancementCorrectionSheet item={{ ...CORRECTED_CAPE, costMeso: CORRECTED_CAPE.apiCostMeso, corrected: false }} dateKey={TODAY} onClose={noop} />
  )),
  layer('EnhancementCorrectionSheet · 보정한 칸', 383, () => <EnhancementCorrectionSheet item={CORRECTED_CAPE} dateKey={TODAY} onClose={noop} />),
  layer('CashbookScreen · FaqSheet', 749, () => <FaqOf />),
]

/** `App/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = {
  hunt: cashbookScene('사냥 기록', WEEKLY, 'top', newHuntSheet('간편 입력')),
  list: cashbookScene('가계부', WEEKLY),
} as const

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 11월 25일 세나의 사냥. 조각 120개를 판 몫이 Figma 거래 내역의 `+6,840만` 이다 */
const SENA_HUNT = incomeOf(SENA, {
  id: '8c41e7d2-5f39-4a6b-b1d8-3e7f2a9c0b64',
  earnedOn: '2026-11-25',
  category: 'hunting',
  mesoAmount: 68_400_000,
  hunt: { mode: 'manual', typedMeso: 0, sojae: 1, fragments: 120, fragmentPrice: 570_000 },
  recordedAt: '2026-11-25T12:00:00.000Z',
})

/** 11월 25일 강은호가 선택받은 세렌 익스트림의 백옥의 보스 반지 상자에서 얻어 판 리스트레인트 링 Lv.4. 몫이 Figma 거래 내역의 `+4.75억` 이다 */
const RING_SOLD = soldDropOf(KANG_EUNHO, '2026-11-25', {
  dropRecordId: '4b9c2e17-6d58-4a3f-8e91-0f5a7c3d2b86',
  bossKey: 'chosen_seren',
  difficulty: 'extreme',
  periodKey: '2026-11-19',
  itemId: '50d332a0-777c-410e-9ced-38bb99d0716f',
  category: 'equipment',
  itemKey: 'restraint_ring',
  itemName: '리스트레인트 링',
  boxOriginKey: 'white_boss_ring_box',
  boxOrigin: '백옥의 보스 반지 상자',
  ringLevel: 4,
  recordedAt: '2026-11-25T10:00:00.000Z',
  priceMeso: 500_000_000,
  saleFeePercent: 5,
})

/** 11월 25일 진격캐넌이 이름을 직접 쳐서 산 아케인셰이드 아처글러브. 목록으로 고르지 않아 그림이 없다. 26일 지출에 들 자리가 없어 Figma 거래 내역보다 하루 앞이다 */
const GLOVES_BUY = spendOf(JINGYEOK_CANNON, {
  id: 'e5f17a83-2c64-4b9d-a0e3-9d6b8c1f4e27',
  spentOn: '2026-11-25',
  category: 'item_purchase',
  item: '아케인셰이드 아처글러브',
  itemKind: 'equipment',
  mesoAmount: 320_000_000,
  memo: '17성 작 완료',
  recordedAt: '2026-11-25T09:00:00.000Z',
})

/** 11월 22일 진격캐넌이 판 고통의 근원 */
const SOURCE_SALE = incomeOf(JINGYEOK_CANNON, {
  id: '2d8e6b41-7f03-4c95-b6a2-5e1c9f8d3a70',
  earnedOn: '2026-11-22',
  category: 'item_sale',
  itemKey: 'source_of_suffering',
  itemKind: 'equipment',
  mesoAmount: 3_840_000_000,
  memo: '경매장에서 판매',
  recordedAt: '2026-11-22T11:00:00.000Z',
})

/** 거래 내역의 줄. 26일은 가계부 그날 목록의 손입력 기록과 두 연마석이고, 거래가 아닌 기록은 앱처럼 `tradeRowsOf` 가 거른다 */
const TRADE_ROWS = tradeRowsOf([...MANUAL_RECORDS, SENA_HUNT, GLOVES_BUY, SOURCE_SALE], [FAITH_SOLD, LIFE_SOLD, RING_SOLD])

const TRADE_DATA: TradeHistoryData = {
  rows: TRADE_ROWS,
  owners: tradeOwnerOptionsOf(
    TRADE_ROWS,
    DEMO_CHARACTERS.map((character) => character.ocid),
    [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID],
  ),
  floorDateKey: historyFloorDateKey(TODAY),
}

/** 캐릭터 칸의 월드 엠블럼을 찾을 캐릭터 */
const TRADE_CHARACTERS = DEMO_CHARACTERS.map((character) => ({ ocid: character.ocid, worldKey: character.worldKey }))

const TRADE_SCENE: TradeHistoryScene = { data: TRADE_DATA, characters: TRADE_CHARACTERS }

/** 페이지를 처음 연 필터 */
const TRADE_FILTER: TradeFilter = { ...defaultTradePeriod(TODAY), side: 'all', owner: null, query: '' }

/** 기록 key 의 줄 */
function tradeRow(key: string): TradeRow {
  const row = TRADE_ROWS.find((one) => one.key === key)
  if (row === undefined) throw new Error(`거래 줄이 없다: ${key}`)
  return row
}

/** 거래 내역 한 장. 루트 스택에 쌓이는 하위 페이지라 하단 바가 없다 */
function tradeScene(name: string, scene: TradeHistoryScene): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>
          <ScrollAt position="top">
            <TradeHistoryScreen scene={scene} fetchedAt={FETCHED_AT} />
          </ScrollAt>
        </StackScreen>
      </AtNow>
    ),
  }
}

/** 상세 시트를 연 줄 하나 */
function tradeDetail(key: string): ReactNode {
  return <TradeDetailSheet row={tradeRow(key)} todayDateKey={TODAY} onGoToTrade={noop} onClose={noop} />
}

const RING_KEY = `drop:${RING_SOLD.drop.dropRecordId}`

const TRADE_PARTS: readonly PartItem[] = [
  part('TradeRow · 판매', 358, 68, () => <TradeRowCard row={tradeRow(ITEM_SALE.record.id)} onPress={noop} />),
  part('TradeRow · 구매', 358, 68, () => <TradeRowCard row={tradeRow(BUFF_SPEND.record.id)} onPress={noop} />),
  part('TradeFilterCard', 358, 152, () => <TradeFilterCard filter={TRADE_FILTER} todayDateKey={TODAY} owners={TRADE_DATA.owners} characters={TRADE_CHARACTERS} />),
  part('TradeDayHeader', 97, 20, () => <TradeDayHeader title={tradeDateLabel(TODAY, TODAY, true)} />),
]

/** 시트 칸의 높이는 브라우저에 그린 시트 높이에 아래 여백 10 을 더한 값이다 */
const TRADE_LAYERS: readonly PartItem[] = [
  layer('TradeDetailSheet · 보스 드롭 판매', 422, () => tradeDetail(RING_KEY)),
  layer('TradeDetailSheet · 아이템 구매', 401, () => tradeDetail(GLOVES_BUY.record.id)),
]

/** App/Modal 에 놓는 창 칸. 가계부와 거래 내역의 창 · 시트 칸이다 */
export const MODAL_ITEMS: readonly PartItem[] = [...LAYER_ITEMS, ...TRADE_LAYERS]

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...cashbookScene('세로 월간', MONTHLY), device: 'tablet-port' },
  { ...cashbookScene('세로 주간', WEEKLY), device: 'tablet-port' },
  { ...cashbookScene('세로 수입 추가 · 분류', WEEKLY, 'top', incomeSheet('category')), device: 'tablet-port' },
  { ...tradeScene('세로 거래 내역', TRADE_SCENE), device: 'tablet-port' },
  { ...cashbookScene('가로 월간', MONTHLY), device: 'tablet-land' },
  { ...cashbookScene('가로 주간', WEEKLY), device: 'tablet-land' },
  { ...tradeScene('가로 거래 내역', TRADE_SCENE), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/가계부',
  rows: [
    [
      { kind: 'parts', id: 'cashbook-parts', title: '가계부 · 부품', width: 1240, items: PARTS_ITEMS },
      { kind: 'parts', id: 'cashbook-layers', title: '가계부 · 창 · 시트', width: 1330, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'cashbook-screen',
        title: '가계부 · 화면',
        themes: ALL_THEMES,
        scenes: [
          cashbookScene('주간 · 맨 위', WEEKLY),
          cashbookScene('주간 · 맨 아래', WEEKLY, 'bottom'),
          cashbookScene('월간 · 맨 위', MONTHLY),
          cashbookScene('월간 · 맨 아래', MONTHLY, 'bottom'),
        ],
      },
      {
        kind: 'screens',
        id: 'cashbook-state',
        title: '가계부 · 상태',
        themes: TWO_THEMES,
        scenes: [
          cashbookScene('결정석 줄 펼침', { ...WEEKLY, expandedRowKey: rowKeyOf(KANG_EUNHO_CRYSTAL) }, EXPANDED_POSITION),
          cashbookScene('드롭 판매 줄 펼침', { ...WEEKLY, expandedRowKey: rowKeyOf(KANG_EUNHO_DROP_SALE) }, EXPANDED_POSITION),
          cashbookScene('기록 없는 날', { ...WEEKLY, selectedDateKey: EMPTY_DAY, dayRecords: [] }),
          cashbookScene('불러오는 중', { ...WEEKLY, amounts: {}, dayRecords: null }),
          cashbookScene('불러오지 못함', { ...WEEKLY, amounts: {}, dayRecords: null, failed: true }),
          cashbookScene('기록 추가', { ...WEEKLY, dialOpen: true }),
          cashbookScene('수입 추가 · 분류', WEEKLY, 'top', incomeSheet('category')),
          cashbookScene('수입 고치기 · 사냥', WEEKLY, 'top', incomeSheet('hunt')),
          cashbookScene('수입 고치기 · 사냥 · 코어가 나오는 지역', WEEKLY, 'top', incomeSheet('coreHunt')),
          cashbookScene('수입 고치기 · 아이템 판매', WEEKLY, 'top', incomeSheet('itemSale')),
          cashbookScene('수입 고치기 · 수정이 서버 답을 기다림', WEEKLY, 'top', incomeSheet('hunt', 'save')),
          cashbookScene('수입 고치기 · 삭제가 서버 답을 기다림', WEEKLY, 'top', incomeSheet('hunt', 'remove')),
          // 시트가 열려 있는 동안의 토스트는 화면 위쪽에 선다. 하단 바 위의 자리는 시트에 가려진다
          cashbookScene('수입 고치기 · 서버가 받지 않음', WEEKLY, 'top', <>{incomeSheet('hunt')}<ToastStack place="top" toasts={[EDIT_FAILED]} /></>),
          cashbookScene('지출 추가 · 분류', WEEKLY, 'top', <SpendSheet onClose={noop} />),
          cashbookScene('기록 시작일 11월 24일 · 월간 · 19일 앞은 흐린 칸 · 이전 달 잠김', START_MONTHLY),
          cashbookScene(`기록 시작일 11월 24일 · 주간 · ${formatDayLabel(BOSS_ONLY_DAY)} 고름 · 보스 기록만`, START_WEEKLY),
        ],
      },
    ],
    [
      { kind: 'parts', id: 'trade-history-parts', title: '거래 내역 · 부품', width: 1380, items: TRADE_PARTS },
      { kind: 'parts', id: 'trade-history-layers', title: '거래 내역 · 창 · 시트', width: 900, items: TRADE_LAYERS },
    ],
    [
      { kind: 'screens', id: 'trade-history-screen', title: '거래 내역 · 화면', themes: ALL_THEMES, scenes: [tradeScene('거래 내역', TRADE_SCENE)] },
      {
        kind: 'screens',
        id: 'trade-history-state',
        title: '거래 내역 · 상태',
        themes: TWO_THEMES,
        scenes: [
          tradeScene('거래 내역 · 불러오는 중', { ...TRADE_SCENE, data: null }),
          tradeScene('거래 내역 · 불러오지 못함', { ...TRADE_SCENE, data: null, failed: true }),
          tradeScene('거래 내역 · 기록 없음', { ...TRADE_SCENE, data: { ...TRADE_DATA, rows: [], owners: [] } }),
          tradeScene('거래 내역 · 상세 · 보스 드롭 판매', { ...TRADE_SCENE, openedKey: RING_KEY }),
          tradeScene('거래 내역 · 상세 · 아이템 구매', { ...TRADE_SCENE, openedKey: GLOVES_BUY.record.id }),
        ],
      },
    ],
  ],
}
