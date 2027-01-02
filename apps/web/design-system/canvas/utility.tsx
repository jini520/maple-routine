/**
 * 화면 캔버스의 `Web/유틸리티` 페이지. 유틸리티 홈 · MASPI · 판매 분배금 계산기 · 주간 보스 수입 계산기 페이지와 계산기 위에 뜨는 창이다.
 * 같은 종류의 Figma 섹션을 캔버스 화면 하나에 묶고, 페이지 섹션은 높이 한도를 넘어 도구 차례로 둘로 나눈다. 좁음 · 중간 폭의 페이지는 끝에
 * 둔다.
 *
 * 시세는 Figma 유틸리티 페이지의 값이고 앱 캔버스와 같다. 기준일은 11월 25일이고 전일 대비는 모두 0.0% 다. 꺾은선은 Figma 가 그린 선의
 * 좌표에서 되돌린 값이다. 장비 상세 그래프는 Figma 가 신념의 연마석 그래프를 눈금만 바꿔 그려 범위와 맞지 않아, 그 아이템 목록 줄의 작은
 * 꺾은선 값으로 그린다. 계산기는 데모의 주간 보스 12개를 아델을 뺀 다섯 캐릭터가 고른 상태다
 */
import type { ReactNode } from 'react'

import { calculatorPickerSections } from '@maple-routine/core/features/boss-profit-calculator/picker'
import { recordCharactersLabel, recordTitle, recordTotalMeso } from '@maple-routine/core/features/boss-profit-calculator/records-view'
import type { TotalCharacter } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { ItemSplit } from '@maple-routine/core/features/item-split/use-item-split'
import type { MarketBoard } from '@maple-routine/core/features/market/use-market-board'
import { autoFeeFrom, type AutoFee } from '@maple-routine/core/features/mvp-grade/store'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { bossPayoutMeso, totalPayoutMeso, type CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { activeDifficultiesNow, bossNameOf, bossShortNameOf, getMaxPartySize, isSeasonBoss } from '@maple-routine/core/lib/boss/bosses'
import { sharesFromPercentText } from '@maple-routine/core/lib/boss/party-shares'
import { transferPerMember } from '@maple-routine/core/lib/cashbook/item-split'
import { mesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { unitTextOf } from '@maple-routine/core/lib/meso-input/meso-unit'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { MarketEntry, MarketItemResponse, MarketSeriesPoint, MaspiResponse } from '@maple-routine/core/server/market'
import type { BossProfitCalculatorRecord } from '@maple-routine/core/storage/boss-profit-calculator-records'
import type { BossDifficulty } from '@maple-routine/core/types'
import { FileText } from 'lucide-react'

import { CalculatorBossCard, CalculatorCharacterCard, CalculatorSaveBar, CalculatorTotalCard } from '../../src/components/organisms/CalculatorCards'
import { CalculatorBossPickerModal, CalculatorRecordsModal } from '../../src/components/organisms/CalculatorModals'
import { NoticeModal } from '../../src/components/organisms/NoticeModal'
import { PartySizeModal } from '../../src/components/organisms/PartySizeModal'
import { BossProfitCalculatorBody } from '../../src/components/templates/BossProfitCalculatorBody'
import { ItemSplitBody } from '../../src/components/templates/ItemSplitBody'
import { MaspiBody, shownItemKey } from '../../src/components/templates/MaspiBody'
import { UtilityHomeBody } from '../../src/components/templates/UtilityHomeBody'
import type { WebTheme } from '../../src/theme/theme-boot'
import { ADELE, DEMO_CHARACTERS, DEMO_FEE_CONTEXT, DEMO_WEEKLY_BOSSES, KANG_EUNHO, demoPartySize, type DemoCharacter } from '../demo'
import { noop, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 시세의 기준일. 장면의 오늘(11월 26일) 하루 전이다 */
const BASIS_DATE = '2026-11-25'

/** 기준일에서 끝나는 날짜 `count` 개. 날짜 차례다 */
function datesEnding(last: string, count: number): string[] {
  const end = Date.parse(`${last}T00:00:00Z`)
  return Array.from({ length: count }, (_, index) => new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10))
}

const DATES = datesEnding(BASIS_DATE, 30)

/** Figma `MaspiIndexCard` 꺾은선의 세로 좌표. 위가 0 이고 높이 38 이다 */
const MASPI_LINE_Y = [
  0.07, 0, 2.43, 1.45, 12.47, 9.46, 13.58, 11.48, 5.39, 31.8, 36.76, 37.22, 33.74, 33.66, 31.95, 27.43, 33.98, 34.4, 35.28, 33.97, 30.55,
  28.13, 24.32, 26.46, 32.79, 32.93, 33.24, 37.13, 37.42, 38,
]
const MASPI_CLOSE = 9005.77
const MASPI_CHANGE = -16.38

/** 지수. 마지막 두 점의 좌표 차이가 전일 대비라서 그 비로 좌표를 지수로 돌린다 */
const MASPI: MaspiResponse = {
  date: BASIS_DATE,
  close: MASPI_CLOSE,
  change: MASPI_CHANGE,
  series: MASPI_LINE_Y.map((y, index) => {
    const last = MASPI_LINE_Y.length - 1
    const perUnit = -MASPI_CHANGE / ((MASPI_LINE_Y[last] ?? 0) - (MASPI_LINE_Y[last - 1] ?? 0))
    return { date: DATES[index] ?? BASIS_DATE, value: Math.round((MASPI_CLOSE + ((MASPI_LINE_Y[last] ?? 0) - y) * perUnit) * 100) / 100 }
  }),
}

const EOK = 100_000_000

/** Figma `MarketChart` 의 세로 좌표를 가격으로 바꾸는 함수. 32억 눈금이 6, 24억 눈금이 184 에 선다 */
function chartPrice(y: number): number {
  return Math.round((32 - ((y - 6) / 44.5) * 2) * EOK)
}

/** Figma 신념의 연마석 상세 그래프의 기준가 선. 점마다 선 상자 위 끝(36.1)에서 잰 좌표다 */
const FAITH_PRICE_Y = [
  0, 2.4, 4.81, 7.21, 9.62, 12.02, 14.43, 14.43, 27.78, 41.13, 39.15, 36.68, 30.01, 36.68, 36.68, 36.68, 41.58, 50.03, 44.1, 63.87, 63.87, 63.87,
  73.15, 82.42, 91.69, 100.96, 100.96, 100.96, 100.96, 100.96,
]
/** 같은 그래프의 범위 띠. 앞의 10일은 띠가 없고, 점마다 띠 상자 위 끝(60.8)에서 잰 좌표다 */
const FAITH_HIGH_Y = [0, 4.09, 2.22, 9.1, 9.15, 8.99, 12.08, 21.39, 12.79, 32.14, 27.81, 27.81, 31.72, 35.62, 39.52, 43.43, 43.43, 43.43, 43.43, 43.43]
const FAITH_LOW_Y = [14.46, 11.99, 5.3, 12.03, 12.04, 11.99, 16.89, 26.52, 20.51, 42.38, 41.89, 41.89, 51.86, 61.83, 71.8, 81.77, 81.77, 81.77, 81.77, 81.77]
const BAND_START = FAITH_PRICE_Y.length - FAITH_HIGH_Y.length

/** 신념의 연마석 기준일 값. 그래프 좌표를 돌린 값은 반올림이 남아 마지막 날은 목록의 값으로 둔다 */
const FAITH_TODAY = { price: 2_611_111_111, low: 2_586_000_000, high: 2_759_000_000 }

const FAITH_SERIES: MarketSeriesPoint[] = FAITH_PRICE_Y.map((y, index) => {
  const last = index === FAITH_PRICE_Y.length - 1
  const band = index - BAND_START
  return {
    date: DATES[index] ?? BASIS_DATE,
    price: last ? FAITH_TODAY.price : chartPrice(36.1 + y),
    low: band < 0 ? null : last ? FAITH_TODAY.low : chartPrice(60.8 + (FAITH_LOW_Y[band] ?? 0)),
    high: band < 0 ? null : last ? FAITH_TODAY.high : chartPrice(60.8 + (FAITH_HIGH_Y[band] ?? 0)),
  }
})

/**
 * 목록 줄 하나. 작은 꺾은선은 Figma 의 세로 좌표(위가 0, 높이 26)를 범위 폭으로 늘려 끝이 기준가가 되게 한다
 * @param ys Figma `MarketSpark` 의 점 좌표
 */
function entry(itemKey: string, price: number, low: number, high: number, ys: readonly number[]): MarketEntry {
  const end = ys[ys.length - 1] ?? 0
  return {
    itemKey,
    price,
    changePct: 0,
    low,
    high,
    grade: 'normal',
    spark: ys.map((y) => Math.round(price + ((end - y) / 26) * (high - low))),
  }
}

const COMPLETE_UNDER_CONTROL = entry('complete_under_control', 18_000_000_000, 18_000_000_000, 18_040_000_000, [
  3, 2.57, 4.63, 2.57, 7.14, 11.83, 11.83, 11.83, 0, 24.29, 24.29, 25.71, 23.14, 23.14, 24.17, 25.71, 26, 23.14, 25.71, 23.15, 25.71, 23.14, 23.14,
  23.14, 23.14, 23.14, 23.14, 23.14, 23.14, 23.14,
])

/** 장비 목록. 기준가가 높은 차례다 */
const EQUIPMENT: readonly MarketEntry[] = [
  COMPLETE_UNDER_CONTROL,
  entry('source_of_suffering', 4_700_000_000, 4_616_000_000, 4_753_000_000, [
    16.25, 11.92, 7.58, 3.25, 1.44, 0, 0, 0, 0, 10.11, 19.5, 23.72, 19.5, 23.72, 19.5, 16.57, 22.75, 16.25, 17.55, 13, 16.25, 15.27, 16.25, 9.75, 13.49,
    26, 13.49, 26, 26, 26,
  ]),
  entry('giant_terror', 3_800_000_000, 3_793_000_000, 3_900_000_000, [
    4.89, 7.65, 4.59, 0, 4.59, 11.05, 11.05, 7.65, 14.07, 20.49, 20.9, 22.94, 23.96, 26, 23.55, 13.76, 22.94, 20.49, 19.88, 20.19, 19.27, 19.27, 17.74,
    16.82, 21.41, 16.82, 19.88, 19.88, 19.88, 19.88,
  ]),
  entry('dreamy_belt', 3_600_000_000, 3_583_000_000, 3_752_000_000, [
    8.67, 4.33, 4.38, 4.33, 4.38, 0, 4.33, 4.33, 8.67, 21.67, 21.67, 21.67, 22.97, 22.97, 26, 26, 14.73, 18.78, 21.67, 17.33, 17.33, 17.33, 5.2, 11.35,
    21.67, 13, 21.67, 21.67, 21.67, 21.67,
  ]),
  entry('restraint_ring_lv4', 3_200_000_000, 3_174_000_000, 3_241_000_000, [
    1.24, 0, 3.71, 18.57, 26, 13.62, 13.62, 11.14, 9.66, 22.29, 18.57, 17.46, 14.86, 14.86, 11.14, 7.43, 14.86, 17.83, 15.27, 14.86, 13.62, 13, 11.51,
    11.14, 18.57, 14.86, 18.57, 18.57, 18.57, 18.57,
  ]),
  entry('magic_eyepatch', 2_600_000_000, 2_521_000_000, 2_675_000_000, [
    8.07, 8.07, 8.07, 0, 8.07, 3.59, 8.07, 8.07, 8.07, 22.41, 21.52, 26, 19.28, 21.97, 19.28, 17.03, 17.03, 21.52, 16.14, 26, 14.34, 4.13, 12.55, 14.54,
    18.53, 26, 19.52, 26, 26, 26,
  ]),
  entry('continuous_ring_lv4', 2_200_000_000, 2_196_000_000, 2_285_000_000, [
    2.05, 0, 19.16, 15.36, 23.26, 19.16, 16.88, 13.68, 16.88, 20.68, 24.63, 9.27, 19.16, 12.32, 12.32, 12.32, 15.91, 23.95, 21.21, 18.4, 19.16, 12.32,
    10.26, 16.88, 26, 20.87, 26, 26, 26, 26,
  ]),
  entry('loose_control_machine_mark', 1_300_000_000, 1_278_000_000, 1_334_000_000, [
    13.76, 9.18, 6.88, 2.21, 10.71, 0, 18.35, 10.71, 14.53, 24.3, 26, 22.18, 22.18, 25.15, 22.18, 18.35, 25.15, 18.35, 22.94, 22.94, 16.06, 18.35, 11.56,
    18.35, 13.26, 10.71, 13.26, 10.71, 10.71, 10.71,
  ]),
  entry('commander_force_earring', 1_200_000_000, 1_185_000_000, 1_214_000_000, [
    0, 0, 5.2, 0, 0, 0, 0, 2.6, 5.78, 19.93, 26, 21.67, 26, 17.33, 17.33, 17.33, 21.67, 21.38, 21.67, 26, 19.26, 22.53, 9.97, 25.04, 17.33, 17.33, 17.33,
    17.33, 17.33, 17.33,
  ]),
]

/** 신념의 연마석 목록 줄. 작은 꺾은선은 상세 그래프의 30일 기준가다 */
const FAITH_ENTRY: MarketEntry = { ...entry('faith_whetstone', FAITH_TODAY.price, FAITH_TODAY.low, FAITH_TODAY.high, [0]), spark: FAITH_SERIES.map((point) => point.price) }

/** 소비 목록. 기준가가 높은 차례다 */
const CONSUMABLE: readonly MarketEntry[] = [
  FAITH_ENTRY,
  entry('life_whetstone', 700_000_000, 690_000_000, 701_000_000, [
    0, 5.62, 11.24, 4.92, 15.46, 18.97, 18.97, 18.97, 11.95, 4.92, 9.14, 7.03, 13.35, 7.26, 0.23, 5.97, 13.35, 9.6, 12.82, 15.46, 15.46, 15.46, 22.02,
    23.89, 26, 26, 26, 26, 26, 26,
  ]),
  // 이 아이템은 시세가 26일만 쌓였다
  entry('soul_ether_3', 370_000_000, 367_000_000, 377_000_000, [
    0, 0, 3.96, 7.91, 11.87, 15.83, 19.78, 23.74, 20.91, 18.09, 15.83, 13.57, 11.3, 11.3, 11.3, 23.74, 23.74, 23.74, 24.3, 24.87, 25.43, 26, 26, 26, 26,
    26,
  ]),
]

/** 목록 줄의 시세를 상세 시세로. 날마다의 범위 띠는 데모에 없어 비운다 */
function marketOf(one: MarketEntry, series: MarketSeriesPoint[]): MarketItemResponse {
  return { itemKey: one.itemKey, price: one.price, changePct: one.changePct, low: one.low, high: one.high, grade: one.grade, date: BASIS_DATE, series }
}

/** 컴플리트 언더컨트롤의 상세. 30일 기준가는 목록 줄의 작은 꺾은선이다 */
const COMPLETE_MARKET = marketOf(
  COMPLETE_UNDER_CONTROL,
  COMPLETE_UNDER_CONTROL.spark.map((price, index) => ({ date: DATES[index] ?? BASIS_DATE, price, low: null, high: null })),
)

const FAITH_MARKET = marketOf(FAITH_ENTRY, FAITH_SERIES)

/** 장면의 지금과 오늘 */
const NOW = new Date(SCENE_NOW)
const TODAY_KEY = getCurrentKstDateKey(NOW)

/**
 * MASPI 목록 상태. 배선의 `useMarketBoard` 가 내는 값을 데모 값으로 채운다
 * @param entries 고른 목록. `undefined` 는 받는 중이다
 */
function marketBoard(kind: MarketBoard['kind'], entries: readonly MarketEntry[] | undefined): MarketBoard {
  return {
    kind,
    selectKind: noop,
    entries,
    date: entries === undefined ? null : BASIS_DATE,
  }
}

const EQUIPMENT_BOARD = marketBoard('장비', EQUIPMENT)

/** 판매 분배금 계산기 상태. 배선의 `useItemSplit` 처럼 정산 금액은 core 가 센다. 둘이 나누고 수수료는 둘 다 3% 다 */
function itemSplit(salePriceMeso: number, mode: ItemSplit['mode']): ItemSplit {
  const shares = mode === '비율' ? sharesFromPercentText('50') : null
  return {
    unit: 'base',
    selectUnit: noop,
    saleText: salePriceMeso === 0 ? '' : unitTextOf(mesoTextOf(salePriceMeso), 'base'),
    typeSale: noop,
    addSale: noop,
    clearSale: noop,
    salePriceMeso,
    mode,
    selectMode: noop,
    partySize: 2,
    setPartySize: noop,
    percentText: '50',
    typePercent: noop,
    saleFeePercent: 3,
    setSaleFeePercent: noop,
    splitFeePercent: 3,
    setSplitFeePercent: noop,
    transfer: transferPerMember({
      salePriceMeso,
      partySize: 2,
      saleFeePercent: 3,
      splitFeePercent: 3,
      myShare: shares?.myShare ?? null,
      sharesTotal: shares?.sharesTotal ?? null,
    }),
  }
}

/** 33억에 판 판매가 */
const SALE_PRICE = 3_300_000_000

/** 자동 수수료. 배선처럼 그 캐릭터의 오늘 등급 요율이다 */
const autoFeeOf = (ocid: string): AutoFee => autoFeeFrom(DEMO_FEE_CONTEXT, ocid, TODAY_KEY)
const autoFeePercentOf = (ocid: string): number => autoFeeOf(ocid).percent

/** 데모 캐릭터가 고른 주간 보스. 분배는 균등이고 수수료는 등급을 따른다 */
function weeklyBossesOf(ocid: string): CalculatorBoss[] {
  return DEMO_WEEKLY_BOSSES.map(([bossKey, difficulty]) => ({
    bossKey,
    difficulty,
    partySize: demoPartySize(ocid, bossKey),
    shares: { myShare: null, sharesTotal: null, splitFeePercent: null },
  }))
}

/** 보스를 고른 캐릭터. 아델은 아직 고르지 않았다 */
const PICKING = DEMO_CHARACTERS.filter((character) => character.ocid !== ADELE.ocid)

function bossesOf(ocid: string): CalculatorBoss[] {
  return PICKING.some((character) => character.ocid === ocid) ? weeklyBossesOf(ocid) : []
}

const CHARACTER_TOTALS: readonly TotalCharacter[] = DEMO_CHARACTERS.map((character) => ({
  ocid: character.ocid,
  name: character.name,
  meso: totalPayoutMeso(bossesOf(character.ocid), NOW, autoFeePercentOf(character.ocid)),
}))

const BOSS_COUNT = DEMO_CHARACTERS.reduce((sum, character) => sum + bossesOf(character.ocid).length, 0)

/** 보스 고르기 창의 등록된 보스. 데모 주간 보스다 */
const REGISTERED: readonly PickerTile[] = DEMO_WEEKLY_BOSSES.map(([bossKey, difficulty]) => ({ bossKey, difficulty }))

/** 오늘 저장해 계산기에 열려 있는 기록. 지금 계산기와 같은 보스다 */
const OPENED_RECORD: BossProfitCalculatorRecord = {
  id: '5d2f8a61-3c4e-4b7a-9e15-0f6c2b8d7a93',
  savedAt: '2026-11-26T09:24:00.000Z',
  characters: PICKING.map((character) => ({ ocid: character.ocid, bosses: weeklyBossesOf(character.ocid) })),
}

/** 지난주 강은호만 따로 남긴 기록 */
const LAST_WEEK_RECORD: BossProfitCalculatorRecord = {
  id: 'a8e4c1b7-62d0-4f39-8b5e-c7a91d3f0e26',
  savedAt: '2026-11-19T12:10:00.000Z',
  characters: [{ ocid: KANG_EUNHO.ocid, bosses: weeklyBossesOf(KANG_EUNHO.ocid) }],
}

/** 계산 기록 창의 줄. 배선처럼 줄의 글자와 합계는 core `records-view` 가 센다 */
const RECORD_VIEWS = [OPENED_RECORD, LAST_WEEK_RECORD].map((record) => ({
  id: record.id,
  ...recordTitle(record.savedAt),
  characters: recordCharactersLabel(
    record,
    DEMO_CHARACTERS.map((character) => ({ ocid: character.ocid, characterName: character.name })),
  ),
  totalMeso: recordTotalMeso(record, NOW, autoFeePercentOf),
}))

/** 파티 인원 창의 보스. Figma 처럼 강은호의 진 힐라다 */
const PARTY_BOSS = bossesOf(KANG_EUNHO.ocid).find((boss) => boss.bossKey === 'verus_hilla')

function UtilityHomePage({ theme }: { readonly theme: WebTheme }): React.JSX.Element {
  const faq = useFaqSheet('utility')
  return (
    <WebPage pathname="/utility" theme={theme}>
      <UtilityHomeBody faq={faq} />
    </WebPage>
  )
}

/**
 * MASPI 페이지. 배선(`maspi-host.tsx`)처럼 오른쪽 상세는 `shownItemKey` 가 고른 목록 맨 위 줄이고 기간은 30일이다. 좁은 폭에서 목록 줄을 누르면
 * 상세가 목록 대신 선다(`detailOpen`)
 */
function MaspiPage({
  theme,
  maspi,
  board,
  detail,
  detailOpen = false,
}: {
  readonly theme: WebTheme
  readonly maspi: MaspiResponse | undefined
  readonly board: MarketBoard
  readonly detail: MarketItemResponse | null | undefined
  readonly detailOpen?: boolean
}): React.JSX.Element {
  const faq = useFaqSheet('utility-maspi')
  return (
    <WebPage pathname="/utility/maspi" theme={theme}>
      <MaspiBody
        faq={faq}
        maspi={maspi}
        board={board}
        selectedKey={shownItemKey(board.entries, null)}
        onSelect={noop}
        onOpenDetail={noop}
        detailOpen={detailOpen}
        onBackToList={noop}
        detail={detail}
        period="30일"
        onPeriod={noop}
      />
    </WebPage>
  )
}

function ItemSplitPage({ theme, split }: { readonly theme: WebTheme; readonly split: ItemSplit }): React.JSX.Element {
  const faq = useFaqSheet('utility-item-split')
  return (
    <WebPage pathname="/utility/item-split" theme={theme}>
      <ItemSplitBody faq={faq} split={split} onCopy={noop} />
    </WebPage>
  )
}

/** 주간 보스 수입 계산기 페이지. 배선(`boss-profit-calculator-host.tsx`)이 넘기는 카드를 데모 값으로 채운다 */
function CalculatorPage({
  theme,
  selected,
  children,
}: {
  readonly theme: WebTheme
  /** 고른 캐릭터. `null` 이면 아직 읽는 중이다 */
  readonly selected: DemoCharacter | null
  readonly children?: ReactNode
}): React.JSX.Element {
  const faq = useFaqSheet('utility-boss-profit-calculator')
  if (selected === null) {
    return (
      <WebPage pathname="/utility/boss-profit-calculator" theme={theme}>
        <BossProfitCalculatorBody faq={faq} state="loading" onOpenRecords={noop} onSave={noop} />
      </WebPage>
    )
  }
  const bosses = bossesOf(selected.ocid)
  const feePercent = autoFeePercentOf(selected.ocid)
  const total = totalPayoutMeso(bosses, NOW, feePercent)
  return (
    <WebPage pathname="/utility/boss-profit-calculator" theme={theme}>
      <BossProfitCalculatorBody
        faq={faq}
        state="ready"
        onOpenRecords={noop}
        onSave={noop}
        totalCard={<CalculatorTotalCard characters={CHARACTER_TOTALS} bossCount={BOSS_COUNT} selectedOcid={selected.ocid} />}
        characterCards={DEMO_CHARACTERS.map((character) => (
          <CalculatorCharacterCard
            key={character.ocid}
            character={{ name: character.name, level: character.level, imageUrl: character.imageUrl }}
            meso={CHARACTER_TOTALS.find((total) => total.ocid === character.ocid)?.meso ?? 0}
            chosenBosses={bossesOf(character.ocid).filter((boss) => !isSeasonBoss(boss.bossKey)).length}
            selected={character.ocid === selected.ocid}
            onSelect={noop}
          />
        ))}
        bossCard={
          <CalculatorBossCard
            character={{ name: selected.name, imageUrl: selected.imageUrl }}
            total={total}
            bosses={bosses}
            countedBosses={bosses.filter((boss) => !isSeasonBoss(boss.bossKey)).length}
            payoutOf={(boss) => bossPayoutMeso(boss, NOW, feePercent)}
            onOpenPicker={noop}
            onImport={noop}
            onReset={noop}
            onChangeDifficulty={noop}
            onChangePartySize={noop}
            onOpenParty={noop}
          />
        }
        saveBar={<CalculatorSaveBar character={{ name: selected.name, imageUrl: selected.imageUrl }} total={total} onSave={noop} />}
      />
      {children}
    </WebPage>
  )
}

/** 진 힐라 파티 인원 창. 배선처럼 가격은 이번 주, 요율은 강은호의 오늘 등급이다 */
function PartyWindow(): React.JSX.Element | null {
  if (PARTY_BOSS === undefined) return null
  const { bossKey, difficulty, partySize } = PARTY_BOSS
  return (
    <PartySizeModal
      bossKey={bossKey}
      bossName={bossShortNameOf(bossKey, bossNameOf(bossKey, bossKey))}
      difficulties={activeDifficultiesNow(bossKey)}
      difficulty={difficulty}
      partySize={partySize}
      maxPartySize={getMaxPartySize(bossKey, difficulty)}
      shares={{ crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null, splitFeeAuto: true }}
      crystalPriceMeso={currentCrystalPriceMeso(bossKey, difficulty, 'weekly', NOW)}
      autoFee={autoFeeOf(KANG_EUNHO.ocid)}
      onApply={noop}
      onClose={noop}
    />
  )
}

/** 강은호 보스 고르기 창. 배선처럼 고른 보스를 처음 값으로 연다 */
function PickerWindow(): React.JSX.Element {
  return (
    <CalculatorBossPickerModal
      character={{ ocid: KANG_EUNHO.ocid, name: KANG_EUNHO.name, imageUrl: KANG_EUNHO.imageUrl }}
      sections={calculatorPickerSections({ worldKey: KANG_EUNHO.worldKey, registered: REGISTERED, now: NOW })}
      initial={bossesOf(KANG_EUNHO.ocid)}
      makeBoss={(tile) => ({
        bossKey: tile.bossKey,
        difficulty: tile.difficulty as BossDifficulty,
        partySize: demoPartySize(KANG_EUNHO.ocid, tile.bossKey),
        shares: { myShare: null, sharesTotal: null, splitFeePercent: null },
      })}
      onApply={noop}
      onClose={noop}
    />
  )
}

/** 결과 저장을 누르면 뜨는 덮어쓰기 물음. 배선과 같은 글이다 */
function SaveWindow(): React.JSX.Element {
  return (
    <NoticeModal
      icon={FileText}
      tone="accent"
      title="기존 저장된 기록에 덮어쓸까요?"
      description="새 기록으로 따로 남길 수도 있어요."
      action={{ label: '덮기', onClick: noop }}
      secondary={{ label: '새 기록으로', onClick: noop }}
      onClose={noop}
    />
  )
}

/** 페이지 장면. 높이는 브라우저에서 잰 그 페이지의 높이다 */
function pageScene(name: string, height: number, render: (theme: WebTheme) => ReactNode): Scene {
  return { name, width: PAGE_WIDTH, height, render }
}

/** 강은호를 고른 계산기를 화면 한 장으로 자르고 그 위에 창을 띄운 장면 */
function calculatorWindowScene(name: string, layer: ReactNode): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <CalculatorPage theme={theme} selected={KANG_EUNHO}>
        {layer}
      </CalculatorPage>
    ),
  }
}

/** 계산 기록 창. 열린 기록이 있는 목록과 기록이 없는 목록이다 */
const RECORDS = (): ReactNode => <CalculatorRecordsModal records={RECORD_VIEWS} loaded openedId={OPENED_RECORD.id} onOpen={noop} onDelete={noop} onClose={noop} />
const NO_RECORDS = (): ReactNode => <CalculatorRecordsModal records={[]} loaded openedId={null} onOpen={noop} onDelete={noop} onClose={noop} />
/** 지난주 기록의 삭제가 서버 답을 기다리는 창. 그 줄의 휴지통 자리에 스피너가 서고 다른 줄의 휴지통도 눌리지 않는다 */
const RECORDS_REMOVING = (): ReactNode => (
  <CalculatorRecordsModal
    records={RECORD_VIEWS}
    loaded
    openedId={OPENED_RECORD.id}
    removingId={LAST_WEEK_RECORD.id}
    onOpen={noop}
    onDelete={noop}
    onClose={noop}
  />
)

/** `Web/Modal` 의 유틸리티 섹션 칸. 높이는 그린 창을 잰 값이다 */
const MODALS: readonly Scene[] = [
  windowScene('UtilityModal · 웹 · 주간 보스 수입 계산기 · 파티 인원', 400, 370, () => <PartyWindow />),
  windowScene('UtilityModal · 웹 · 주간 보스 수입 계산기 · 계산 기록', 480, 373, RECORDS),
  windowScene('UtilityModal · 웹 · 주간 보스 수입 계산기 · 계산 기록 · 기록 없음', 480, 329, NO_RECORDS),
  windowScene('UtilityModal · 웹 · 주간 보스 수입 계산기 · 보스 선택', 720, 905, () => <PickerWindow />),
  windowScene('NoticeModal · 주간 보스 수입 계산기 · 저장 물음', 400, 326, () => <SaveWindow />),
]

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

export const page: CanvasPage = {
  name: 'Web/유틸리티',
  rows: [
    [
      board('web-utility-maspi', '유틸리티 홈 · MASPI', [
        pageScene('유틸리티 · 홈', 907, (theme) => <UtilityHomePage theme={theme} />),
        pageScene('MASPI · 장비', 1679, (theme) => (
          <MaspiPage theme={theme} maspi={MASPI} board={EQUIPMENT_BOARD} detail={COMPLETE_MARKET} />
        )),
        pageScene('MASPI · 소비', 1302, (theme) => (
          <MaspiPage theme={theme} maspi={MASPI} board={marketBoard('소비', CONSUMABLE)} detail={FAITH_MARKET} />
        )),
        pageScene('MASPI · 불러오는 중', 984, (theme) => (
          <MaspiPage theme={theme} maspi={undefined} board={marketBoard('장비', undefined)} detail={undefined} />
        )),
        pageScene('MASPI · 시세 없음', 1046, (theme) => (
          <MaspiPage theme={theme} maspi={MASPI} board={marketBoard('소비', [])} detail={null} />
        )),
      ]),
    ],
    [
      board('web-utility-calculators', '판매 분배금 계산기 · 주간 보스 수입 계산기', [
        pageScene('판매 분배금 계산기 · 기본', 1123, (theme) => <ItemSplitPage theme={theme} split={itemSplit(SALE_PRICE, '기본')} />),
        pageScene('판매 분배금 계산기 · 판매가 없음', 1123, (theme) => <ItemSplitPage theme={theme} split={itemSplit(0, '기본')} />),
        pageScene('판매 분배금 계산기 · 비율', 1123, (theme) => <ItemSplitPage theme={theme} split={itemSplit(SALE_PRICE, '비율')} />),
        pageScene('주간 보스 수입 계산기 · 기본', 1422, (theme) => <CalculatorPage theme={theme} selected={KANG_EUNHO} />),
        pageScene('주간 보스 수입 계산기 · 보스 없음', 1422, (theme) => <CalculatorPage theme={theme} selected={ADELE} />),
        pageScene('주간 보스 수입 계산기 · 불러오는 중', 840, (theme) => <CalculatorPage theme={theme} selected={null} />),
      ]),
    ],
    [
      board('web-utility-calculator-windows', '주간 보스 수입 계산기 · 창', [
        calculatorWindowScene('주간 보스 수입 계산기 · 저장 물음', <SaveWindow />),
        calculatorWindowScene('주간 보스 수입 계산기 · 파티 인원', <PartyWindow />),
        calculatorWindowScene('주간 보스 수입 계산기 · 계산 기록', RECORDS()),
        calculatorWindowScene('주간 보스 수입 계산기 · 계산 기록 · 기록 없음', NO_RECORDS()),
        calculatorWindowScene('주간 보스 수입 계산기 · 계산 기록 · 삭제가 서버 답을 기다림', RECORDS_REMOVING()),
        calculatorWindowScene('주간 보스 수입 계산기 · 보스 선택', <PickerWindow />),
      ]),
    ],
    [
      board('web-utility-phone', '유틸리티 · 좁은 폭', [
        narrowScene('phone', '유틸리티 · 홈', (theme) => <UtilityHomePage theme={theme} />, { height: 1391 }),
        narrowScene('phone', 'MASPI · 장비', (theme) => <MaspiPage theme={theme} maspi={MASPI} board={EQUIPMENT_BOARD} detail={COMPLETE_MARKET} />, { height: 1811 }),
        narrowScene('phone', 'MASPI · 목록 줄을 누르면 서는 상세 페이지', (theme) => <MaspiPage theme={theme} maspi={MASPI} board={EQUIPMENT_BOARD} detail={COMPLETE_MARKET} detailOpen />, { height: 1434 }),
      ]),
      board('web-utility-phone-calculators', '유틸리티 · 좁은 폭 · 계산기', [
        narrowScene('phone', '판매 분배금 계산기', (theme) => <ItemSplitPage theme={theme} split={itemSplit(SALE_PRICE, '기본')} />, { height: 1384 }),
        narrowScene('phone', '제목 위의 2차 메뉴를 펼친 뒤', (theme) => (
          <Pressed names={['유틸리티판매 분배금 계산기']}>
            <ItemSplitPage theme={theme} split={itemSplit(SALE_PRICE, '기본')} />
          </Pressed>
        )),
        narrowScene('phone', '주간 보스 수입 계산기', (theme) => <CalculatorPage theme={theme} selected={KANG_EUNHO} />, { height: 2164 }),
      ]),
      board('web-utility-mid', '유틸리티 · 중간 폭', [
        narrowScene('mid', '유틸리티 · 홈', (theme) => <UtilityHomePage theme={theme} />, { height: 1181 }),
        narrowScene('mid', 'MASPI · 장비', (theme) => <MaspiPage theme={theme} maspi={MASPI} board={EQUIPMENT_BOARD} detail={COMPLETE_MARKET} />, { height: 1733 }),
        narrowScene('mid', '판매 분배금 계산기', (theme) => <ItemSplitPage theme={theme} split={itemSplit(SALE_PRICE, '기본')} />, { height: 1177 }),
        narrowScene('mid', '주간 보스 수입 계산기', (theme) => <CalculatorPage theme={theme} selected={KANG_EUNHO} />, { height: 1668 }),
      ]),
    ],
  ],
  modals: MODALS,
}
