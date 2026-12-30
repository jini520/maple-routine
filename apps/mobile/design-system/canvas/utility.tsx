/**
 * 화면 캔버스의 `App/유틸리티` 페이지. 유틸리티 · MASPI · 판매 분배금 계산기 · 주간 보스 수입 계산기의 부품 · 창 · 시트 · 화면 · 상태다.
 *
 * 시세는 Figma 유틸리티 페이지의 값이다. 기준일은 11월 25일이고 전일 대비는 모두 0.0% 다. 꺾은선은 Figma 가 그린 선의 좌표에서 되돌린 값이다.
 * 작은 꺾은선은 최저와 최고 사이로 늘려 그려 모양만 맞으면 되므로, 좌표를 그날 범위 폭으로 늘려 끝이 기준가가 되게 했다.
 * 계산기는 데모의 주간 보스 12개를 아델을 뺀 다섯 캐릭터가 고른 상태다. 파티 인원은 데모의 파티 인원이고 수수료는 데모 MVP 등급의 요율이다
 */
import type { ReactNode } from 'react'

import { totalLegendRows, type TotalCharacter } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { bossPayoutMeso, totalPayoutMeso, type CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'
import type { MarketEntry, MarketItemResponse, MarketSeriesPoint, MaspiResponse } from '@maple-routine/core/server/market'
import type { BossProfitCalculatorRecord } from '@maple-routine/core/storage/boss-profit-calculator-records'

import { donutStepColors } from '../../src/components/molecules/DonutRing/donut-steps'
import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import { ADELE, DEMO_CHARACTERS, DEMO_MVP_GRADE, DEMO_WEEKLY_BOSSES, KANG_EUNHO, demoPartySize } from '../demo'
import { View } from '../native'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { BossProfitCalculatorRecordsScreen, CalcRecordRow, type CalculatorRecordsScene } from '../screens/utility/BossProfitCalculatorRecordsScreen'
import { BossProfitCalculatorScreen, CalculatorPartyModal, CalculatorSaveNotice, type CalculatorScene } from '../screens/utility/BossProfitCalculatorScreen'
import { ItemSplitScreen, type ItemSplitScene } from '../screens/utility/ItemSplitScreen'
import { MaspiItemScreen } from '../screens/utility/MaspiItemScreen'
import { MaspiScreen, type MaspiScene } from '../screens/utility/MaspiScreen'
import { ToolCard, TOOLS, UtilityScreen } from '../screens/utility/UtilityScreen'
import { BossRow } from '../screens/utility/boss-profit-calculator/BossRow'
import { CalculatorBossPickerSheet } from '../screens/utility/boss-profit-calculator/CalculatorBossPickerSheet'
import { TotalCard, TotalLegendRow } from '../screens/utility/boss-profit-calculator/TotalCard'
import { MarketChart } from '../screens/utility/maspi/MarketChart'
import { MarketRow, MarketSpark } from '../screens/utility/maspi/MarketRow'
import { MaspiCard } from '../screens/utility/maspi/MaspiCard'
import type { MaspiItemScene } from '../screens/utility/maspi/MaspiItemDetail'
import { useThemeAppearance } from '../theme'
import { ScrollAt, StackScreen, TabScreen } from './frame'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'
import { LEDGER_NOW } from './ledger'

function noop(): void {}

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
    const perUnit = -MASPI_CHANGE / (MASPI_LINE_Y[last] - MASPI_LINE_Y[last - 1])
    return { date: DATES[index], value: Math.round((MASPI_CLOSE + (MASPI_LINE_Y[last] - y) * perUnit) * 100) / 100 }
  }),
}

const EOK = 100_000_000

/** Figma `MarketChart` 의 세로 좌표를 가격으로 돌린다. 32억 눈금이 6, 24억 눈금이 184 에 선다 */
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
    date: DATES[index],
    price: last ? FAITH_TODAY.price : chartPrice(36.1 + y),
    low: band < 0 ? null : last ? FAITH_TODAY.low : chartPrice(60.8 + FAITH_LOW_Y[band]),
    high: band < 0 ? null : last ? FAITH_TODAY.high : chartPrice(60.8 + FAITH_HIGH_Y[band]),
  }
})

/**
 * 목록 줄 하나. 작은 꺾은선은 Figma 의 세로 좌표(위가 0, 높이 26)를 범위 폭으로 늘려 끝이 기준가가 되게 한다
 * @param ys Figma `MarketSpark` 의 점 좌표
 */
function entry(itemKey: string, price: number, low: number, high: number, ys: readonly number[]): MarketEntry {
  const end = ys[ys.length - 1]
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

/** 장비 목록. 기준가가 높은 차례다 */
const EQUIPMENT: readonly MarketEntry[] = [
  entry('complete_under_control', 18_000_000_000, 18_000_000_000, 18_040_000_000, [
    3, 2.57, 4.63, 2.57, 7.14, 11.83, 11.83, 11.83, 0, 24.29, 24.29, 25.71, 23.14, 23.14, 24.17, 25.71, 26, 23.14, 25.71, 23.15, 25.71, 23.14, 23.14,
    23.14, 23.14, 23.14, 23.14, 23.14, 23.14, 23.14,
  ]),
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

const FAITH_MARKET: MarketItemResponse = {
  itemKey: 'faith_whetstone',
  price: FAITH_TODAY.price,
  changePct: 0,
  low: FAITH_TODAY.low,
  high: FAITH_TODAY.high,
  grade: 'normal',
  date: BASIS_DATE,
  series: FAITH_SERIES,
}

const EQUIPMENT_SCENE: MaspiScene = { maspi: MASPI, kind: '장비', entries: EQUIPMENT, date: BASIS_DATE }
const CONSUMABLE_SCENE: MaspiScene = { ...EQUIPMENT_SCENE, kind: '소비', entries: CONSUMABLE }
const FAITH_SCENE: MaspiItemScene = { itemKey: 'faith_whetstone', market: FAITH_MARKET, period: '30일' }

/** 태블릿은 고른 아이템의 상세가 목록 옆에 선다 */
const TABLET_MASPI_SCENE: MaspiScene = { ...CONSUMABLE_SCENE, detail: FAITH_SCENE }

/** 판매 분배금 계산기. 33억에 판 것을 둘이 나누고 수수료는 둘 다 3% 다 */
const ITEM_SPLIT: ItemSplitScene = {
  unit: 'base',
  salePriceMeso: 3_300_000_000,
  mode: '기본',
  partySize: 2,
  percentText: '50',
  saleFeePercent: 3,
  splitFeePercent: 3,
}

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

const BOSSES_BY_OCID: Readonly<Record<string, readonly CalculatorBoss[]>> = Object.fromEntries(
  PICKING.map((character) => [character.ocid, weeklyBossesOf(character.ocid)]),
)

const CALCULATOR: CalculatorScene = {
  loaded: true,
  characters: DEMO_CHARACTERS,
  selectedOcid: KANG_EUNHO.ocid,
  bossesByOcid: BOSSES_BY_OCID,
  mvpGrade: DEMO_MVP_GRADE,
  registered: DEMO_WEEKLY_BOSSES.map(([bossKey, difficulty]): PickerTile => ({ bossKey, difficulty })),
}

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

const RECORDS: CalculatorRecordsScene = {
  records: [OPENED_RECORD, LAST_WEEK_RECORD],
  openedId: OPENED_RECORD.id,
  characters: DEMO_CHARACTERS,
  mvpGrade: DEMO_MVP_GRADE,
}

/** 장면의 시각 상자. 계산기의 가격 · 시즌 보스와 기록의 금액이 화면의 오늘로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={LEDGER_NOW}>{children}</SceneClockContext.Provider>
}

/** 하위 페이지 한 장. 루트 스택에 쌓이는 화면이라 하단 바가 없다 */
function stackScene(name: string, render: () => ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <StackScreen>
          <ScrollAt position="top">{render()}</ScrollAt>
        </StackScreen>
      </AtNow>
    ),
  }
}

const UTILITY_SCENE: Scene = {
  name: '유틸리티',
  render: () => (
    <AtNow>
      <TabScreen page="Utility">
        <UtilityScreen />
      </TabScreen>
    </AtNow>
  ),
}

function maspiScene(name: string, scene: MaspiScene): Scene {
  return stackScene(name, () => <MaspiScreen scene={scene} />)
}

function calculatorScene(name: string, scene: CalculatorScene): Scene {
  return stackScene(name, () => <BossProfitCalculatorScreen scene={scene} />)
}

/** 부품 하나의 칸. 장면의 시각 상자 안에 그린다 */
function part(name: string, width: number, height: number, render: () => ReactNode, theme?: ThemeName): PartItem {
  return { name, width, height, theme, render: () => <AtNow>{render()}</AtNow> }
}

const DARK: ThemeName = '혼테일'

/** 데모 등급의 경매장 수수료(%) */
const FEE_PERCENT = auctionFeePercentOf(DEMO_MVP_GRADE)

/** 합계 카드의 캐릭터마다 주간 수입. 계산기 화면 판과 같은 core 함수로 장면의 시각에 센다 */
const CHARACTER_TOTALS: readonly TotalCharacter[] = DEMO_CHARACTERS.map((character) => ({
  ocid: character.ocid,
  name: character.name,
  meso: totalPayoutMeso(BOSSES_BY_OCID[character.ocid] ?? [], new Date(LEDGER_NOW), FEE_PERCENT),
}))
const CHARACTER_TOTAL_SUM = CHARACTER_TOTALS.reduce((sum, character) => sum + character.meso, 0)
const KANG_EUNHO_TOTAL = CHARACTER_TOTALS.find((character) => character.ocid === KANG_EUNHO.ocid)?.meso ?? 0

/** Figma `CalcBossRow` 가 그린 줄. 강은호의 칼로스 익스트림이다 */
const KALOS = (BOSSES_BY_OCID[KANG_EUNHO.ocid] ?? []).find((boss) => boss.bossKey === 'guardian_kalos')

/** 강은호의 범례 줄. 색은 합계 카드처럼 금액 차례의 조각 단계 색이다 */
function LegendRow(props: { strong: boolean }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const step = totalLegendRows(CHARACTER_TOTALS).find((row) => row.key === KANG_EUNHO.ocid)?.step ?? 0
  const color = donutStepColors(definition.primary, definition.surface, definition.mode)[step] ?? definition.primary
  return <TotalLegendRow name={KANG_EUNHO.name} meso={KANG_EUNHO_TOTAL} total={CHARACTER_TOTAL_SUM} color={color} strong={props.strong} grouped={false} />
}

const TOOL_PARTS: readonly PartItem[] = (['maspi', 'itemSplit', 'bossProfit'] as const).flatMap((id) => [
  part(`ToolCard · ${id} · light`, 358, 108, () => <ToolCard tool={TOOLS[id]} mode="light" />),
  part(`ToolCard · ${id} · dark`, 358, 108, () => <ToolCard tool={TOOLS[id]} mode="dark" />, DARK),
])

const SPARK_PARTS: readonly PartItem[] = [...EQUIPMENT, ...CONSUMABLE].map((one) =>
  part(`MarketSpark · ${one.itemKey}`, 64, 32, () => <MarketSpark spark={one.spark} />),
)

const PARTS_ITEMS: readonly PartItem[] = [
  ...TOOL_PARTS,
  part('MaspiIndexCard', 358, 131, () => <MaspiCard maspi={MASPI} />),
  part('MarketRow', 358, 81, () => <MarketRow entry={EQUIPMENT[0]} onPress={noop} />),
  part('MarketChart', 330, 208, () => <MarketChart series={FAITH_SERIES} />),
  ...SPARK_PARTS,
  part('CalcBossRow', 358, 78, () => (
    <View className="rounded-[22px] bg-surface">
      {KALOS !== undefined && (
        <BossRow
          boss={KALOS}
          payoutMeso={bossPayoutMeso(KALOS, new Date(LEDGER_NOW), FEE_PERCENT)}
          onChangeDifficulty={noop}
          onChangePartySize={noop}
          onOpenParty={noop}
        />
      )}
    </View>
  )),
  part('TotalLegendRow · strong=false', 192, 18, () => <LegendRow strong={false} />),
  part('TotalLegendRow · strong=true', 192, 18, () => <LegendRow strong />),
  part('TotalCard', 358, 228, () => (
    <View className="-mx-4">
      <TotalCard characters={CHARACTER_TOTALS} bossCount={PICKING.length * DEMO_WEEKLY_BOSSES.length} selectedOcid={KANG_EUNHO.ocid} />
    </View>
  )),
  part('CalcRecordRow · opened=false', 358, 88, () => (
    <CalcRecordRow record={OPENED_RECORD} opened={false} characters={DEMO_CHARACTERS} mvpGrade={DEMO_MVP_GRADE} />
  )),
  part('CalcRecordRow · opened=true', 358, 88, () => <CalcRecordRow record={OPENED_RECORD} opened characters={DEMO_CHARACTERS} mvpGrade={DEMO_MVP_GRADE} />),
]

function MaspiFaq(): React.JSX.Element | null {
  const faq = useFaqSheet('utility-maspi')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 화면 위에 뜨는 시트 · 창 하나의 칸. 기기 폭에 시트 높이와 아래 여백 10 을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

const PICKER_SHEET = (
  <CalculatorBossPickerSheet
    character={{ ocid: KANG_EUNHO.ocid, name: KANG_EUNHO.name, imageUrl: KANG_EUNHO.imageUrl, worldKey: KANG_EUNHO.worldKey }}
    registered={CALCULATOR.registered}
    initial={BOSSES_BY_OCID[KANG_EUNHO.ocid] ?? []}
    onApply={noop}
    onClose={noop}
  />
)

/** 시트 칸의 높이는 브라우저에 그린 시트 높이에 아래 여백 10 을 더한 값이다 */
const LAYER_ITEMS: readonly PartItem[] = [
  layer('CalculatorBossPickerSheet', 613, () => PICKER_SHEET),
  layer('BossProfitCalculatorScreen · NoticeModal', 300, () => <CalculatorSaveNotice />),
  layer('MaspiScreen · FaqSheet', 458, () => <MaspiFaq />),
]

/** 계산기에서 파티 인원 모달을 연 보스. 모달 장면과 창 목록의 칸이 함께 쓴다 */
const PARTY_BOSS = 'verus_hilla'

/** App/Modal 에 놓는 창 칸. 창 · 시트 칸에 계산기 장면에만 그린 파티 인원 모달을 더한다 */
export const MODAL_ITEMS: readonly PartItem[] = [
  ...LAYER_ITEMS,
  layer('BossProfitCalculatorScreen · PartySizeModal', 340, () => <CalculatorPartyModal scene={CALCULATOR} bossKey={PARTY_BOSS} />),
]

/** `App/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = { calculator: calculatorScene('주간 보스 수입 계산기', CALCULATOR) } as const

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...UTILITY_SCENE, name: '세로 유틸리티', device: 'tablet-port' },
  { ...maspiScene('세로 MASPI', TABLET_MASPI_SCENE), device: 'tablet-port' },
  { ...stackScene('세로 판매 분배금 계산기', () => <ItemSplitScreen scene={ITEM_SPLIT} />), device: 'tablet-port' },
  { ...calculatorScene('세로 주간 보스 수입 계산기', CALCULATOR), device: 'tablet-port' },
  { ...UTILITY_SCENE, name: '가로 유틸리티', device: 'tablet-land' },
  { ...calculatorScene('가로 주간 보스 수입 계산기', CALCULATOR), device: 'tablet-land' },
  { ...stackScene('가로 계산 기록', () => <BossProfitCalculatorRecordsScreen scene={RECORDS} />), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/유틸리티',
  rows: [
    [
      { kind: 'parts', id: 'utility-parts', title: '유틸리티 · 부품', width: 1600, items: PARTS_ITEMS },
      { kind: 'parts', id: 'utility-layers', title: '유틸리티 · 창 · 시트', width: 1330, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'utility-screen',
        title: '유틸리티 · 화면',
        themes: ALL_THEMES,
        scenes: [
          UTILITY_SCENE,
          maspiScene('MASPI · 장비', EQUIPMENT_SCENE),
          maspiScene('MASPI · 소비', CONSUMABLE_SCENE),
          stackScene('MASPI 상세 · 신념의 연마석', () => <MaspiItemScreen scene={FAITH_SCENE} />),
          stackScene('판매 분배금 계산기', () => <ItemSplitScreen scene={ITEM_SPLIT} />),
          calculatorScene('주간 보스 수입 계산기', CALCULATOR),
          stackScene('계산 기록', () => <BossProfitCalculatorRecordsScreen scene={RECORDS} />),
        ],
      },
      {
        kind: 'screens',
        id: 'utility-state',
        title: '유틸리티 · 상태',
        themes: TWO_THEMES,
        scenes: [
          stackScene('판매 분배금 · 판매가 없음', () => <ItemSplitScreen scene={{ ...ITEM_SPLIT, salePriceMeso: 0 }} />),
          stackScene('판매 분배금 · 비율', () => <ItemSplitScreen scene={{ ...ITEM_SPLIT, mode: '비율' }} />),
          maspiScene('MASPI · 불러오는 중', { ...EQUIPMENT_SCENE, entries: undefined }),
          maspiScene('MASPI · 시세 없음', { ...CONSUMABLE_SCENE, entries: [] }),
          calculatorScene('주간 보스 수입 계산기 · 불러오는 중', { ...CALCULATOR, loaded: false }),
          calculatorScene('주간 보스 수입 계산기 · 보스 없음', { ...CALCULATOR, selectedOcid: ADELE.ocid }),
          calculatorScene('주간 보스 수입 계산기 · 보스 선택', { ...CALCULATOR, overlay: 'picker' }),
          calculatorScene('주간 보스 수입 계산기 · 메뉴', { ...CALCULATOR, overlay: 'menu' }),
          calculatorScene('주간 보스 수입 계산기 · 저장 물음', { ...CALCULATOR, overlay: 'save' }),
          calculatorScene('주간 보스 수입 계산기 · 파티 인원', { ...CALCULATOR, overlay: { partyBossKey: PARTY_BOSS } }),
          stackScene('계산 기록 · 기록 없음', () => <BossProfitCalculatorRecordsScreen scene={{ ...RECORDS, records: [], openedId: null }} />),
          stackScene('계산 기록 · 삭제가 서버 답을 기다림', () => (
            <BossProfitCalculatorRecordsScreen scene={{ ...RECORDS, removingId: LAST_WEEK_RECORD.id }} />
          )),
        ],
      },
    ],
  ],
}
