/**
 * 화면 캔버스의 `App/가계부` 페이지. 가계부의 부품 · 시트 · 화면 · 상태와 거래 내역의 부품 · 시트 · 화면 · 상태다. 11월 26일 기록은 데모
 * 캐릭터가 그날 잡은 보스와 Figma 가계부의 손입력 기록이고, 다른 날의 칸 금액은 Figma 월간 화면의 값이다. 거래 내역은 같은 기록에 Figma 거래
 * 내역의 지난 날 거래를 더해 그린다
 */
import type { ReactNode } from 'react'

import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import type { BossCrystalDayRecord, DayRecord, DropSaleDayRecord, ManualDayRecord } from '@maple-routine/core/features/cashbook/records'
import { dayTotalsOf, rowKeyOf } from '@maple-routine/core/features/cashbook/records'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { TradeHistoryData } from '@maple-routine/core/features/trade-history/load'
import { defaultTradePeriod, tradeDateLabel, tradeOwnerOptionsOf, tradeRowsOf, type TradeDrop, type TradeFilter, type TradeRow } from '@maple-routine/core/features/trade-history/rows'
import { findPriceEntry } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { compareBossOrder } from '@maple-routine/core/lib/boss/boss-matching'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { crystalPayoutMeso } from '@maple-routine/core/lib/boss/party-shares'
import type { CalendarAmounts } from '@maple-routine/core/lib/calendar'
import { dropPayoutMeso } from '@maple-routine/core/lib/drop/drop-price'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { SpendRecord } from '@maple-routine/core/storage/spend'

import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import {
  DEMO_CHARACTERS,
  DEMO_MAPLE_ID,
  DEMO_MVP_GRADE,
  DEMO_SECOND_MAPLE_ID,
  DEMO_WEEKLY_BOSSES,
  DEMO_WEEKLY_CLEARED,
  demoPartySize,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  SENA,
  type DemoCharacter,
} from '../demo'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { CashbookScreen, DayRecordRow, DayTotal, PeriodSummary, type CashbookScene } from '../screens/cashbook/CashbookScreen'
import type { SheetCharacter } from '../screens/cashbook/income/form-shared'
import { IncomeSheet } from '../screens/cashbook/IncomeSheet'
import { SpendSheet } from '../screens/cashbook/SpendSheet'
import { TradeDetailSheet } from '../screens/trade-history/TradeDetailSheet'
import { TradeDayHeader, TradeFilterCard, TradeHistoryScreen, TradeRowCard, type TradeHistoryScene } from '../screens/trade-history/TradeHistoryScreen'
import { ScrollAt, StackScreen, TabScreen, type ScrollPosition } from './frame'
import type { CanvasPage, PartItem, Scene } from './layout'

/** 장면의 지금. 보스 수입 페이지와 같은 순간이다 */
const CASHBOOK_NOW = Date.parse('2026-11-26T18:30:00+09:00')
/** 머리 아래 `기준` 줄의 시각 */
const FETCHED_AT = '2026-11-26T12:34:56'
/** 기록을 그리는 날. 이번 주의 첫날이다 */
const TODAY = '2026-11-26'
/** 그날 기록이 없는 날 */
const EMPTY_DAY = '2026-11-27'

function noop(): void {}

/** 결정석 몫을 나눌 파티 설정. 데모 파티는 고르게 나눈다 */
const EVEN_SHARES = { myShare: null, sharesTotal: null, splitFeePercent: null }

/** 그 캐릭터가 이번 주에 잡은 보스의 결정석 줄. 몫은 보스 수입 페이지의 주간 행과 같은 가격 · 파티 인원이다 */
function crystalRecord(character: DemoCharacter): BossCrystalDayRecord {
  const cleared = DEMO_WEEKLY_CLEARED[character.ocid] ?? []
  const bosses = DEMO_WEEKLY_BOSSES.filter(([bossKey]) => cleared.includes(bossKey))
    .map(([bossKey, difficulty]) => {
      const priceMeso = findPriceEntry(bossKey, difficulty, TODAY, new Date(CASHBOOK_NOW))?.priceMeso ?? 0
      return { bossKey, bossName: bossNameOf(bossKey, bossKey), difficulty, payoutMeso: crystalPayoutMeso(priceMeso, demoPartySize(character.ocid, bossKey), EVEN_SHARES) }
    })
    .sort((left, right) => compareBossOrder({ boss: left.bossKey, difficulty: left.difficulty }, { boss: right.bossKey, difficulty: right.difficulty }))
  return {
    kind: 'bossCrystal',
    ocid: character.ocid,
    characterName: character.name,
    payoutMeso: bosses.reduce((sum, boss) => sum + boss.payoutMeso, 0),
    count: bosses.length,
    bosses,
  }
}

/** 캐릭터의 수입 기록 한 건. 주지 않은 칸은 빈 값이다 */
function incomeOf(
  character: DemoCharacter,
  record: Pick<IncomeRecord, 'id' | 'earnedOn' | 'category' | 'recordedAt'> & Partial<IncomeRecord>,
): Extract<ManualDayRecord, { kind: 'income' }> {
  return {
    kind: 'income',
    characterName: character.name,
    record: {
      ocid: character.ocid,
      item: null,
      itemKey: null,
      mesoAmount: null,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      quantity: null,
      itemKind: null,
      saleFeePercent: null,
      saleFeeMeso: null,
      saleFeeAuto: false,
      hunt: null,
      ...record,
    },
  }
}

/** 캐릭터의 지출 기록 한 건. 주지 않은 칸은 빈 값이다 */
function spendOf(character: DemoCharacter, record: Pick<SpendRecord, 'id' | 'spentOn' | 'category' | 'recordedAt'> & Partial<SpendRecord>): ManualDayRecord {
  return {
    kind: 'spend',
    characterName: character.name,
    record: {
      ocid: character.ocid,
      item: null,
      itemKey: null,
      formItemKeys: null,
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: null,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: null,
      ...record,
    },
  }
}

/** 캐릭터가 솔로로 잡아 가격을 넣은 드롭. 분배는 앱이 솔로에 적는 균등 1인이다 */
function soldDropOf(
  character: DemoCharacter,
  dateKey: string,
  drop: Pick<BossDropRecord, 'dropRecordId' | 'bossKey' | 'difficulty' | 'periodKey' | 'itemId' | 'category' | 'itemKey' | 'itemName' | 'recordedAt' | 'priceMeso'> &
    Partial<BossDropRecord>,
): TradeDrop {
  return {
    dateKey,
    characterName: character.name,
    drop: {
      ocid: character.ocid,
      boss: bossNameOf(drop.bossKey, drop.bossKey),
      dropIndex: 0,
      boxOriginKey: null,
      boxOrigin: null,
      ringLevel: null,
      quantity: 1,
      pricedAt: drop.recordedAt,
      world: character.world,
      worldKey: character.worldKey,
      priceState: 'entered',
      priceSplitMode: 'even',
      pricePartySize: 1,
      priceShare: null,
      priceMyShare: null,
      saleFeePercent: null,
      splitFeePercent: null,
      saleFeeAuto: false,
      splitFeeAuto: false,
      ...drop,
    },
  }
}

/** 강은호가 발드릭스 익스트림에서 먹어 판 신념의 연마석. 가격은 보스 수입 페이지와 같은 Figma 의 값이다 */
const FAITH_SOLD = soldDropOf(KANG_EUNHO, TODAY, {
  dropRecordId: '1e6f3b28-9c47-4d05-a8b2-6f0d4c9e7a13',
  bossKey: 'bardrix',
  difficulty: 'extreme',
  periodKey: TODAY,
  itemId: 'fc521f2f-331e-40c8-bf76-9945a66cdddc',
  category: 'consumable',
  itemKey: 'faith_whetstone',
  itemName: '신념의 연마석',
  recordedAt: '2026-11-26T07:00:00.000Z',
  priceMeso: 3_160_260_000,
})

/** 강은호가 림보 익스트림의 생명의 보스 반지 상자에서 얻어 판 생명의 연마석. 가격은 보스 수입 페이지와 같은 Figma 의 값이다 */
const LIFE_SOLD = soldDropOf(KANG_EUNHO, TODAY, {
  dropRecordId: '7a2d5e94-3b18-4f6c-9e07-2c8b1d4f6a59',
  bossKey: 'limbo',
  difficulty: 'extreme',
  periodKey: TODAY,
  itemId: '59ca892b-6e9c-4c21-9fc4-7e06c12a43e5',
  category: 'consumable',
  itemKey: 'life_whetstone',
  itemName: '생명의 연마석',
  boxOriginKey: 'life_boss_ring_box',
  boxOrigin: '생명의 보스 반지 상자',
  recordedAt: '2026-11-26T06:30:00.000Z',
  priceMeso: 857_480_000,
})

/** 강은호가 판 두 연마석의 판매 줄. 큰 금액이 위인 앱의 차례다 */
const KANG_EUNHO_DROP_SALE: DropSaleDayRecord = {
  kind: 'dropSale',
  ocid: KANG_EUNHO.ocid,
  characterName: KANG_EUNHO.name,
  payoutMeso: dropPayoutMeso(FAITH_SOLD.drop) + dropPayoutMeso(LIFE_SOLD.drop),
  count: 2,
  items: [FAITH_SOLD, LIFE_SOLD].map(({ drop }) => ({ itemKey: drop.itemKey, itemName: drop.itemName, payoutMeso: dropPayoutMeso(drop) })),
}

/** 강은호가 산 콜렉터의 영약 17개 */
const BUFF_SPEND = spendOf(KANG_EUNHO, {
  id: '3f8a2c61-7d4e-4b19-8e0a-5c6d1b2e9f74',
  spentOn: TODAY,
  category: 'buff',
  item: '콜렉터의 영약',
  itemKey: 'collector_elixir',
  quantity: 17,
  mesoAmount: 340_000_000,
  recordedAt: '2026-11-26T08:00:00.000Z',
})

/** 강은호가 판 몽환의 벨트. 판매 대금 3,474,000,000 메소에서 블랙 등급의 자동 수수료 3% 를 뗐다. 값은 Figma 고치기 시트 그대로다 */
const ITEM_SALE = incomeOf(KANG_EUNHO, {
  id: '9b3e6a71-4f2c-4d8b-b5e0-7c1a2f9d6e43',
  earnedOn: TODAY,
  category: 'item_sale',
  itemKey: 'dreamy_belt',
  itemKind: 'equipment',
  mesoAmount: 3_369_780_000,
  saleFeePercent: 3,
  saleFeeMeso: 104_220_000,
  saleFeeAuto: true,
  recordedAt: '2026-11-26T08:10:00.000Z',
})

/** 진격캐넌이 강은호에게 보낸 주간 보스 수입의 수수료 */
const TRANSFER_SPEND = spendOf(JINGYEOK_CANNON, {
  id: 'c2e7b94d-1a35-4f68-9d20-8b4f6e1a7c35',
  spentOn: TODAY,
  category: 'etc',
  item: '주간 보스 수입 이전',
  quantity: 1,
  mesoAmount: 167_000_000,
  transfer: { receiverOcid: KANG_EUNHO.ocid, transferMeso: 3_340_000_000, feePercent: 5, feeAuto: true },
  recordedAt: '2026-11-26T08:20:00.000Z',
})

/** 강은호의 사냥. 획득 메소를 직접 친 4소재 사냥이고, 가격을 안 적은 조각 309개는 보관에 들었다. 값은 Figma 고치기 시트 그대로다 */
const HUNT = incomeOf(KANG_EUNHO, {
  id: '5d0c8f3a-2b7e-4c1d-9a6f-1e4b7c2d8a90',
  earnedOn: TODAY,
  category: 'hunting',
  mesoAmount: 1_100_000_000,
  hunt: { mode: 'manual', typedMeso: 1_100_000_000, sojae: 4, fragments: 309, fragmentPrice: null },
  recordedAt: '2026-11-26T08:30:00.000Z',
})

/** 그날 목록의 손입력 줄. 앱처럼 적은 시각 차례다 */
const MANUAL_RECORDS: readonly ManualDayRecord[] = [BUFF_SPEND, ITEM_SALE, TRANSFER_SPEND, HUNT]

const CRYSTAL_RECORDS = new Map(DEMO_CHARACTERS.filter((character) => DEMO_WEEKLY_CLEARED[character.ocid] !== undefined).map((character) => [character.ocid, crystalRecord(character)]))

function crystalOf(character: DemoCharacter): BossCrystalDayRecord {
  const record = CRYSTAL_RECORDS.get(character.ocid)
  if (record === undefined) throw new Error(`이번 주 처치가 없는 캐릭터: ${character.name}`)
  return record
}

/** 11월 26일의 기록. Figma 의 줄 차례다 */
const DAY_RECORDS: readonly DayRecord[] = [
  crystalOf(KANG_EUNHO),
  KANG_EUNHO_DROP_SALE,
  ...['진격캐넌', '세나', '타요', '청묘'].map((name) => crystalOf(DEMO_CHARACTERS.find((character) => character.name === name) as DemoCharacter)),
  ...MANUAL_RECORDS,
]

/** 억 단위 금액 */
const EOK = 100_000_000

/** Figma 월간 화면의 11월 칸 금액(억). 26일은 그날 기록을 접은 값이라 여기에 없다 */
const MONTH_EOK: Readonly<Record<number, readonly [income: number, expense: number]>> = {
  1: [56, 0],
  4: [0, 10.76],
  5: [813.3, 0.24],
  6: [1225, 78.64],
  7: [614.9, 0.84],
  8: [592.7, 1.4],
  9: [22, 0.74],
  10: [174.8, 7],
  11: [23, 56.58],
  12: [733.1, 4.35],
  13: [403.7, 3.14],
  14: [857.3, 1.3],
  15: [441.4, 6.87],
  16: [21, 90.61],
  17: [8, 1.6],
  18: [48.27, 12.16],
  19: [311.4, 5.14],
  20: [836.8, 11.7],
  21: [687.3, 0.93],
  22: [634.8, 3.3],
  23: [30, 5.5],
  24: [23, 2.72],
  25: [30, 65.1],
}

const AMOUNTS: CalendarAmounts = {
  ...Object.fromEntries(
    Object.entries(MONTH_EOK).map(([day, [income, expense]]) => [`2026-11-${day.padStart(2, '0')}`, { incomeMeso: Math.round(income * EOK), expenseMeso: Math.round(expense * EOK) }]),
  ),
  [TODAY]: dayTotalsOf(DAY_RECORDS),
}

const WEEKLY: CashbookScene = { tab: 'weekly', selectedDateKey: TODAY, amounts: AMOUNTS, dayRecords: DAY_RECORDS, expandedRowKey: null }
const MONTHLY: CashbookScene = { ...WEEKLY, tab: 'monthly' }

/** 장면의 시각 상자. 오늘 · 기간 이름 · 결정석 가격 기간이 화면의 지금으로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={CASHBOOK_NOW}>{children}</SceneClockContext.Provider>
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

const PARTS_ITEMS: readonly PartItem[] = [
  part('PeriodSummary', 358, 76, () => <PeriodSummary {...dayTotalsOf(DAY_RECORDS)} />),
  part('DayTotal', 358, 48, () => <DayTotal {...dayTotalsOf(DAY_RECORDS)} />),
  part('DayRecordRow · 결정석', 358, 58, () => <DayRecordRow entry={KANG_EUNHO_CRYSTAL} expanded={false} />),
  part('DayRecordRow · 결정석 · 펼침', 358, 216, () => <DayRecordRow entry={KANG_EUNHO_CRYSTAL} expanded />),
  part('DayRecordRow · 드롭 판매 · 펼침', 358, 128, () => <DayRecordRow entry={KANG_EUNHO_DROP_SALE} expanded />),
  part('DayRecordRow · 지출', 358, 58, () => <DayRecordRow entry={BUFF_SPEND} expanded={false} />),
  part('DayRecordRow · 수입', 358, 58, () => <DayRecordRow entry={HUNT} expanded={false} />),
]

/** 입력 시트가 고르는 캐릭터. 데모 캐릭터 전부다 */
const SHEET_CHARACTERS: readonly SheetCharacter[] = DEMO_CHARACTERS.map(({ ocid, name, level, worldKey }) => ({ ocid, name, level, worldKey }))

/** 수입 기록 시트. `category` 는 분류 고르기, `hunt` · `itemSale` 은 그 기록을 고치는 시트다. 탭 화면의 `overlay` 와 창 · 시트 칸이 함께 쓴다 */
function incomeSheet(state: 'category' | 'hunt' | 'itemSale'): ReactNode {
  const editing = state === 'hunt' ? HUNT.record : state === 'itemSale' ? ITEM_SALE.record : undefined
  return <IncomeSheet dateKey={TODAY} characters={SHEET_CHARACTERS} editing={editing} mvpGrade={DEMO_MVP_GRADE} onClose={noop} />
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
  layer('IncomeSheet · 고치기 · 사냥', 471, () => incomeSheet('hunt')),
  layer('IncomeSheet · 고치기 · 아이템 판매', 485, () => incomeSheet('itemSale')),
  layer('SpendSheet · 추가 · 분류', 381, () => <SpendSheet onClose={noop} />),
  layer('CashbookScreen · FaqSheet', 749, () => <FaqOf />),
]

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
          cashbookScene('기록 추가', { ...WEEKLY, dialOpen: true }),
          cashbookScene('수입 추가 · 분류', WEEKLY, 'top', incomeSheet('category')),
          cashbookScene('수입 고치기 · 사냥', WEEKLY, 'top', incomeSheet('hunt')),
          cashbookScene('수입 고치기 · 아이템 판매', WEEKLY, 'top', incomeSheet('itemSale')),
          cashbookScene('지출 추가 · 분류', WEEKLY, 'top', <SpendSheet onClose={noop} />),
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
          tradeScene('거래 내역 · 기록 없음', { ...TRADE_SCENE, data: { ...TRADE_DATA, rows: [], owners: [] } }),
          tradeScene('거래 내역 · 상세 · 보스 드롭 판매', { ...TRADE_SCENE, openedKey: RING_KEY }),
          tradeScene('거래 내역 · 상세 · 아이템 구매', { ...TRADE_SCENE, openedKey: GLOVES_BUY.record.id }),
        ],
      },
    ],
  ],
}
