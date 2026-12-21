/**
 * 웹 화면 캔버스의 데모 장부. 앱 캔버스의 장부(`apps/mobile/design-system/canvas/ledger.ts`)를 웹 데모 값으로 옮긴 것이라, 앱과 웹의
 * 가계부 · 거래 내역 · 통계가 같은 기록을 그린다. 금액은 Figma `App/가계부` · `App/통계` 에 적힌 값이고, Figma `Web/가계부` 의 칸 금액 · 그날 목록도 같다.
 *
 * 11월 26일은 가계부 그날 목록의 기록이다. 11월 1~25일은 날마다 합이 Figma 가계부 칸 금액과 같고, 달 합이 Figma 통계의 캐릭터 ·
 * 분류 · 보스 · 사냥 값과 같다. 6~10월은 추이 막대와 누적 선에만 서서 주마다 합만 맞춘다
 */
import type { BossCrystalDayRecord, DayRecord, DropSaleDayRecord, ManualDayRecord } from '@maple-routine/core/features/cashbook/records'
import type { DaysByDate } from '@maple-routine/core/features/stats/aggregate'
import type { TradeDrop } from '@maple-routine/core/features/trade-history/rows'
import { findPriceEntry } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { compareBossOrder } from '@maple-routine/core/lib/boss/boss-matching'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { crystalPayoutMeso } from '@maple-routine/core/lib/boss/party-shares'
import { huntCores } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import { handsMesoOf } from '@maple-routine/core/lib/cashbook/hunting-meso'
import { netProceedsMeso, type FeePercent } from '@maple-routine/core/lib/cashbook/item-split'
import { findSpendChoice } from '@maple-routine/core/lib/cashbook/spend-catalog'
import { dropPayoutMeso } from '@maple-routine/core/lib/drop/drop-price'
import { recordedItemNameOf } from '@maple-routine/core/lib/item-catalog'
import { auctionFeePercentOf } from '@maple-routine/core/lib/mvp/grades'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import type { StoredFragmentMove } from '@maple-routine/core/storage/fragment-ledger'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import type { BossDifficulty } from '@maple-routine/core/types'

import {
  ADELE,
  CHEONGMYO,
  DEMO_CHARACTERS,
  DEMO_DROP_PRICES,
  DEMO_MVP_GRADE,
  DEMO_WEEKLY_BOSSES,
  DEMO_WEEKLY_CLEARED,
  demoPartySize,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  SENA,
  TAYO,
  type DemoCharacter,
} from '../demo'
import { SCENE_NOW } from './frame'
/** 기록을 그리는 날. 이번 주의 첫날이다 */
export const TODAY = '2026-11-26'

/** 억 단위 금액 */
const EOK = 100_000_000

/** 결정석 몫을 나눌 파티 설정. 데모 파티는 고르게 나눈다 */
const EVEN_SHARES = { myShare: null, sharesTotal: null, splitFeePercent: null }

/** 그날 잡은 보스의 결정석 줄. 몫은 보스 수입 페이지와 같은 가격 · 파티 인원이다 */
function crystalRecordOf(character: DemoCharacter, dateKey: string, cleared: readonly (readonly [string, BossDifficulty])[]): BossCrystalDayRecord {
  const bosses = cleared
    .map(([bossKey, difficulty]) => {
      const priceMeso = findPriceEntry(bossKey, difficulty, dateKey, new Date(SCENE_NOW))?.priceMeso ?? 0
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
export function incomeOf(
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
export function spendOf(character: DemoCharacter, record: Pick<SpendRecord, 'id' | 'spentOn' | 'category' | 'recordedAt'> & Partial<SpendRecord>): ManualDayRecord {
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
export function soldDropOf(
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
export const FAITH_SOLD = soldDropOf(KANG_EUNHO, TODAY, {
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
export const LIFE_SOLD = soldDropOf(KANG_EUNHO, TODAY, {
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
export const ITEM_SALE = incomeOf(KANG_EUNHO, {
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
export const HUNT = incomeOf(KANG_EUNHO, {
  id: '5d0c8f3a-2b7e-4c1d-9a6f-1e4b7c2d8a90',
  earnedOn: TODAY,
  category: 'hunting',
  mesoAmount: 1_100_000_000,
  hunt: { mode: 'manual', typedMeso: 1_100_000_000, sojae: 4, fragments: 309, fragmentPrice: null },
  recordedAt: '2026-11-26T08:30:00.000Z',
})

/** 300 레벨 캐릭터가 울티마 폴리스에서 한 사냥. 조각과 코어를 함께 보관했다. 수입 고치기 장면만 쓰고 장부에는 없다 */
export const CORE_HUNT = incomeOf(JINGYEOK_CANNON, {
  id: '3f6b9c12-7d48-4e05-8a3c-b1d7e94f2c60',
  earnedOn: TODAY,
  category: 'hunting',
  mesoAmount: 1_100_000_000,
  hunt: {
    mode: 'manual',
    typedMeso: 1_100_000_000,
    sojae: 4,
    fragments: 309,
    fragmentPrice: null,
    cores: huntCores().map((core) => ({ itemId: core.itemId, quantity: 42, price: null })),
  },
  recordedAt: '2026-11-26T09:30:00.000Z',
})

/** 그날 목록의 손입력 줄. 앱처럼 적은 시각 차례다 */
export const MANUAL_RECORDS: readonly ManualDayRecord[] = [BUFF_SPEND, ITEM_SALE, TRANSFER_SPEND, HUNT]

/** 캐릭터마다 이번 주에 잡은 보스의 결정석 줄. 보스 수입 페이지의 주간 행과 같은 처치다 */
const CRYSTAL_RECORDS = new Map(
  DEMO_CHARACTERS.filter((character) => DEMO_WEEKLY_CLEARED[character.ocid] !== undefined).map((character) => {
    const cleared = DEMO_WEEKLY_CLEARED[character.ocid] ?? []
    return [character.ocid, crystalRecordOf(character, TODAY, DEMO_WEEKLY_BOSSES.filter(([bossKey]) => cleared.includes(bossKey)))]
  }),
)

/** 그 캐릭터의 11월 26일 결정석 줄 */
function crystalOf(character: DemoCharacter): BossCrystalDayRecord {
  const record = CRYSTAL_RECORDS.get(character.ocid)
  if (record === undefined) throw new Error(`이번 주 처치가 없는 캐릭터: ${character.name}`)
  return record
}

/** 11월 26일의 기록. Figma 의 줄 차례다 */
export const TODAY_RECORDS: readonly DayRecord[] = [
  crystalOf(KANG_EUNHO),
  KANG_EUNHO_DROP_SALE,
  ...['진격캐넌', '세나', '타요', '청묘'].map((name) => crystalOf(DEMO_CHARACTERS.find((character) => character.name === name) as DemoCharacter)),
  ...MANUAL_RECORDS,
]

/** 11월의 날짜 key */
function novemberDay(day: number): string {
  return `2026-11-${String(day).padStart(2, '0')}`
}

/** 기록을 적은 시각. 그날 저녁이다 */
function recordedAtOf(dateKey: string, minute: number): string {
  return `${dateKey}T12:${String(minute).padStart(2, '0')}:00.000Z`
}

/** 11월 5 · 12 · 19일 주의 결정석. 데모 주간 보스를 표의 차례로 앞 `split` 개는 첫날에, 나머지는 둘째 날에 판다 */
const WEEKLY_CRYSTAL_DAYS: readonly (readonly [character: DemoCharacter, firstDay: number, split: number, secondDay: number])[] = [
  [ADELE, 8, 10, 10],
  [KANG_EUNHO, 7, 10, 8],
  [JINGYEOK_CANNON, 5, 11, 6],
  [SENA, 6, 12, 6],
  [CHEONGMYO, 5, 10, 7],
  [TAYO, 7, 6, 8],
  [ADELE, 12, 3, 13],
  [KANG_EUNHO, 12, 2, 14],
  [JINGYEOK_CANNON, 13, 4, 14],
  [SENA, 14, 7, 15],
  [CHEONGMYO, 12, 12, 12],
  [TAYO, 12, 6, 15],
  [ADELE, 19, 6, 20],
  [KANG_EUNHO, 20, 11, 21],
  [JINGYEOK_CANNON, 19, 7, 22],
  [SENA, 19, 2, 22],
  [CHEONGMYO, 20, 8, 21],
  [TAYO, 21, 12, 21],
]

/** 캐릭터마다 검은 마법사 익스트림을 잡아 판 날 */
const BLACK_MAGE_DAYS: readonly (readonly [character: DemoCharacter, day: number])[] = [
  [ADELE, 20],
  [KANG_EUNHO, 19],
  [JINGYEOK_CANNON, 19],
  [SENA, 6],
  [CHEONGMYO, 7],
  [TAYO, 21],
]

/** 솔로로 잡아 판 드롭. 판매가는 데모 드롭 시세이고, 경매장에서 판 것은 판매 수수료를 뗀다 */
const DROP_SALES: readonly (readonly [day: number, character: DemoCharacter, itemKey: string, auction: boolean])[] = [
  [6, CHEONGMYO, 'oath_of_death', false],
  [5, ADELE, 'genesis_badge', false],
  [12, KANG_EUNHO, 'complete_under_control', false],
  [10, JINGYEOK_CANNON, 'life_whetstone', true],
]

/** 판 아이템과 수수료를 떼기 전 판매가. 아이템은 홍보 데모 데이터가 판 것이다 */
const ITEM_SALES: readonly (readonly [day: number, character: DemoCharacter, itemKey: string, itemKind: IncomeRecord['itemKind'], quantity: number | null, grossMeso: number, ringLevel: number | null])[] = [
  [1, SENA, 'life_whetstone', 'consumable', 5, 4_185_000_000, null],
  [6, ADELE, 'restraint_ring', 'equipment', null, 3_546_000_000, 4],
  [18, JINGYEOK_CANNON, 'magic_eyepatch', 'equipment', null, 2_866_000_000, null],
  [22, ADELE, 'faith_whetstone', 'consumable', 2, 6_041_000_000, null],
]

/** 산 아이템과 낸 메소. 아이템은 홍보 데모 데이터가 산 것이다 */
const PURCHASES: readonly (readonly [day: number, character: DemoCharacter, itemKey: string, itemKind: SpendRecord['itemKind'], quantity: number | null, meso: number])[] = [
  [6, KANG_EUNHO, 'life_whetstone', 'consumable', 10, 7_864_000_000],
  [11, ADELE, 'giant_terror', 'equipment', null, 4_320_000_000],
  [16, SENA, 'faith_whetstone', 'consumable', 3, 9_061_000_000],
  [25, ADELE, 'source_of_suffering', 'equipment', null, 5_434_000_000],
]

/** 진격캐넌이 강은호에게 보낸 주간 보스 수입. 26일 이전 기록과 같은 수수료다 */
const TRANSFERS: readonly (readonly [day: number, transferMeso: number])[] = [
  [4, 21_520_000_000],
  [11, 21_540_000_000],
  [18, 21_520_000_000],
  [25, 21_520_000_000],
]

/** 보스 버프로 산 영약과 개수. 금액은 지출 목록의 단가로 센다 */
const BUFFS: readonly (readonly [day: number, character: DemoCharacter, itemKey: string, quantity: number])[] = [
  [5, JINGYEOK_CANNON, 'seiram_elixir', 12],
  [7, JINGYEOK_CANNON, 'seiram_elixir', 42],
  [8, JINGYEOK_CANNON, 'collector_elixir', 7],
  [9, KANG_EUNHO, 'seiram_elixir', 37],
  [10, SENA, 'collector_elixir', 35],
  [11, KANG_EUNHO, 'collector_elixir', 12],
  [11, KANG_EUNHO, 'honor_elixir', 1],
  [11, KANG_EUNHO, 'seiram_elixir', 8],
  [12, KANG_EUNHO, 'collector_elixir', 18],
  [12, KANG_EUNHO, 'honor_elixir', 15],
  [13, ADELE, 'collector_elixir', 15],
  [13, ADELE, 'seiram_elixir', 7],
  [14, TAYO, 'honor_elixir', 26],
  [15, CHEONGMYO, 'honor_elixir', 99],
  [15, CHEONGMYO, 'seiram_elixir', 96],
  [17, KANG_EUNHO, 'collector_elixir', 8],
  [18, JINGYEOK_CANNON, 'collector_elixir', 7],
  [19, KANG_EUNHO, 'collector_elixir', 24],
  [19, KANG_EUNHO, 'seiram_elixir', 17],
  [20, JINGYEOK_CANNON, 'collector_elixir', 47],
  [20, JINGYEOK_CANNON, 'honor_elixir', 46],
  [21, SENA, 'honor_elixir', 13],
  [21, SENA, 'seiram_elixir', 14],
  [22, ADELE, 'collector_elixir', 13],
  [22, ADELE, 'honor_elixir', 14],
  [23, SENA, 'collector_elixir', 22],
  [23, SENA, 'honor_elixir', 22],
  [24, CHEONGMYO, 'collector_elixir', 13],
  [24, CHEONGMYO, 'seiram_elixir', 6],
]

/** 획득 메소를 직접 친 4소재 사냥과 보관한 조각 */
const HUNTS: readonly (readonly [day: number, character: DemoCharacter, meso: number, fragments: number])[] = [
  [1, SENA, 1_540_550_000, 375],
  [5, TAYO, 768_970_000, 187],
  [6, ADELE, 1_530_450_000, 373],
  [7, ADELE, 1_992_430_000, 485],
  [7, TAYO, 1_994_270_000, 486],
  [8, JINGYEOK_CANNON, 889_130_000, 217],
  [8, ADELE, 885_430_000, 216],
  [9, JINGYEOK_CANNON, 1_096_310_000, 267],
  [9, CHEONGMYO, 1_103_690_000, 269],
  [10, JINGYEOK_CANNON, 816_290_000, 193],
  [10, KANG_EUNHO, 836_420_000, 204],
  [11, TAYO, 1_152_260_000, 281],
  [11, SENA, 1_147_740_000, 280],
  [12, CHEONGMYO, 449_100_000, 109],
  [13, ADELE, 1_761_780_000, 429],
  [13, SENA, 1_761_780_000, 429],
  [14, KANG_EUNHO, 415_630_000, 101],
  [15, TAYO, 795_000_000, 194],
  [16, JINGYEOK_CANNON, 1_053_690_000, 257],
  [16, ADELE, 1_046_310_000, 255],
  [17, KANG_EUNHO, 800_000_000, 195],
  [18, JINGYEOK_CANNON, 1_023_490_000, 249],
  [18, KANG_EUNHO, 1_023_490_000, 249],
  [19, JINGYEOK_CANNON, 2_071_730_000, 505],
  [19, JINGYEOK_CANNON, 2_071_730_000, 505],
  [20, SENA, 1_472_630_000, 359],
  [21, SENA, 568_630_000, 139],
  [22, KANG_EUNHO, 1_228_800_000, 299],
  [23, ADELE, 1_500_000_000, 365],
  [23, SENA, 1_500_000_000, 365],
  [24, JINGYEOK_CANNON, 1_150_000_000, 280],
  [24, ADELE, 1_150_000_000, 280],
  [25, SENA, 1_500_000_000, 365],
  [25, TAYO, 1_500_000_000, 365],
]

/** 주간 보스 수입 이전의 수수료(%). 26일 이전 기록과 같다 */
const TRANSFER_FEE_PERCENT = 5

/** 아이템 판매의 경매장 수수료(%). 데모 메이플 ID 의 MVP 등급 요율이다 */
const SALE_FEE_PERCENT = auctionFeePercentOf(DEMO_MVP_GRADE) as FeePercent

/** 11월 1~25일의 사냥 기록. 조각 장부가 같은 기록을 읽는다 */
const NOVEMBER_HUNTS: readonly (readonly [string, Extract<ManualDayRecord, { kind: 'income' }>])[] = HUNTS.map(([day, character, meso, fragments], index) => {
  const dateKey = novemberDay(day)
  return [
    dateKey,
    incomeOf(character, {
      id: `ledger-hunt-${index}-${dateKey}`,
      earnedOn: dateKey,
      category: 'hunting',
      mesoAmount: meso,
      hunt: { mode: 'manual', typedMeso: meso, sojae: 4, fragments, fragmentPrice: null },
      recordedAt: recordedAtOf(dateKey, index % 60),
    }),
  ] as const
})

/** 11월 1~25일의 결정석 줄. 캐릭터가 그날 잡은 보스를 한 줄에 모은다 */
function novemberCrystals(): (readonly [string, DayRecord])[] {
  const cleared = new Map<string, { character: DemoCharacter; dateKey: string; bosses: (readonly [string, BossDifficulty])[] }>()
  const add = (character: DemoCharacter, day: number, bosses: readonly (readonly [string, BossDifficulty])[]): void => {
    const dateKey = novemberDay(day)
    const entry = cleared.get(`${dateKey}|${character.ocid}`) ?? { character, dateKey, bosses: [] }
    entry.bosses.push(...bosses)
    cleared.set(`${dateKey}|${character.ocid}`, entry)
  }
  for (const [character, firstDay, split, secondDay] of WEEKLY_CRYSTAL_DAYS) {
    add(character, firstDay, DEMO_WEEKLY_BOSSES.slice(0, split))
    add(character, secondDay, DEMO_WEEKLY_BOSSES.slice(split))
  }
  for (const [character, day] of BLACK_MAGE_DAYS) add(character, day, [['black_mage', 'extreme']])
  return [...cleared.values()]
    .filter(({ bosses }) => bosses.length > 0)
    .map(({ character, dateKey, bosses }) => [dateKey, crystalRecordOf(character, dateKey, bosses)] as const)
}

/** 드롭 하나를 판 판매 줄 */
function dropSaleOf(character: DemoCharacter, itemKey: string, auction: boolean): DropSaleDayRecord {
  const priceMeso = DEMO_DROP_PRICES[itemKey] ?? 0
  const payoutMeso = auction ? netProceedsMeso(priceMeso, SALE_FEE_PERCENT) : priceMeso
  return {
    kind: 'dropSale',
    ocid: character.ocid,
    characterName: character.name,
    payoutMeso,
    count: 1,
    items: [{ itemKey, itemName: recordedItemNameOf(null, itemKey) ?? itemKey, payoutMeso }],
  }
}

/** 11월 1~25일의 기록. 결정석 · 드롭 판매 뒤에 손입력 기록이 선다 */
function novemberRecords(): (readonly [string, DayRecord])[] {
  const dropSales = DROP_SALES.map(([day, character, itemKey, auction]) => [novemberDay(day), dropSaleOf(character, itemKey, auction)] as const)
  const sales = ITEM_SALES.map(([day, character, itemKey, itemKind, quantity, grossMeso, ringLevel], index) => {
    const dateKey = novemberDay(day)
    const mesoAmount = netProceedsMeso(grossMeso, SALE_FEE_PERCENT)
    return [
      dateKey,
      incomeOf(character, {
        id: `ledger-sale-${index}-${dateKey}`,
        earnedOn: dateKey,
        category: 'item_sale',
        itemKey,
        itemKind,
        quantity,
        ...(ringLevel === null ? {} : { ringLevel }),
        mesoAmount,
        saleFeePercent: SALE_FEE_PERCENT,
        saleFeeMeso: grossMeso - mesoAmount,
        saleFeeAuto: true,
        recordedAt: recordedAtOf(dateKey, 10),
      }),
    ] as const
  })
  const purchases = PURCHASES.map(([day, character, itemKey, itemKind, quantity, meso], index) => {
    const dateKey = novemberDay(day)
    return [
      dateKey,
      spendOf(character, { id: `ledger-purchase-${index}-${dateKey}`, spentOn: dateKey, category: 'item_purchase', itemKey, itemKind, quantity, mesoAmount: meso, recordedAt: recordedAtOf(dateKey, 20) }),
    ] as const
  })
  const transfers = TRANSFERS.map(([day, transferMeso], index) => {
    const dateKey = novemberDay(day)
    return [
      dateKey,
      spendOf(JINGYEOK_CANNON, {
        id: `ledger-transfer-${index}-${dateKey}`,
        spentOn: dateKey,
        category: 'etc',
        item: '주간 보스 수입 이전',
        quantity: 1,
        mesoAmount: (transferMeso * TRANSFER_FEE_PERCENT) / 100,
        transfer: { receiverOcid: KANG_EUNHO.ocid, transferMeso, feePercent: TRANSFER_FEE_PERCENT, feeAuto: true },
        recordedAt: recordedAtOf(dateKey, 30),
      }),
    ] as const
  })
  const buffs = BUFFS.map(([day, character, itemKey, quantity], index) => {
    const dateKey = novemberDay(day)
    const unitPrice = findSpendChoice('buff', itemKey)?.item.unitPrice ?? 0
    return [
      dateKey,
      spendOf(character, { id: `ledger-buff-${index}-${dateKey}`, spentOn: dateKey, category: 'buff', itemKey, quantity, mesoAmount: unitPrice * quantity, recordedAt: recordedAtOf(dateKey, 40) }),
    ] as const
  })
  return [...novemberCrystals(), ...dropSales, ...sales, ...NOVEMBER_HUNTS, ...purchases, ...transfers, ...buffs]
}

/** 6월 4일 주 ~ 10월 29일 주의 순수익(억). 10월 29일 주는 10월 몫이고, 그 주의 11월 몫은 11월 기록에 있다 */
const PAST_WEEKS: readonly (readonly [dateKey: string, netEok: number])[] = [
  ['2026-06-04', 2103.2],
  ['2026-06-11', 1657],
  ['2026-06-18', 1848.2],
  ['2026-06-25', 2358.1],
  ['2026-07-02', 2210.9],
  ['2026-07-09', 1768.7],
  ['2026-07-16', 1705.6],
  ['2026-07-23', 1895.1],
  ['2026-07-30', 1831.9],
  ['2026-08-06', 2201.8],
  ['2026-08-13', 1748.5],
  ['2026-08-20', 1748.5],
  ['2026-08-27', 1878],
  ['2026-09-03', 2175],
  ['2026-09-10', 1727.2],
  ['2026-09-17', 1791.2],
  ['2026-09-24', 1791.2],
  ['2026-10-01', 1744.8],
  ['2026-10-08', 1879.7],
  ['2026-10-15', 1693.3],
  ['2026-10-22', 2338.7],
  ['2026-10-29', 2349.5],
]

/** 지난 주마다의 지출(억). Figma 추이 말풍선의 `지출 120억` 이다 */
const PAST_WEEK_EXPENSE_EOK = 120

/** 지난 한 주를 접은 기록. 그 주 목요일에 아델의 결정석 한 줄과 지출 한 줄이다 */
function pastWeekRecords(dateKey: string, netEok: number): (readonly [string, DayRecord])[] {
  const crystal: BossCrystalDayRecord = {
    kind: 'bossCrystal',
    ocid: ADELE.ocid,
    characterName: ADELE.name,
    payoutMeso: Math.round((netEok + PAST_WEEK_EXPENSE_EOK) * EOK),
    count: 0,
    bosses: [],
  }
  const spend = spendOf(ADELE, { id: `ledger-past-${dateKey}`, spentOn: dateKey, category: 'etc', mesoAmount: PAST_WEEK_EXPENSE_EOK * EOK, recordedAt: recordedAtOf(dateKey, 0) })
  return [
    [dateKey, crystal],
    [dateKey, spend],
  ]
}

/** 날짜마다의 기록. 통계는 이 장부를 그대로 읽고, 가계부는 11월 칸 금액을 여기서 낸다 */
export const LEDGER_DAYS: DaysByDate = (() => {
  const days: Record<string, DayRecord[]> = {}
  const entries = [...PAST_WEEKS.flatMap(([dateKey, netEok]) => pastWeekRecords(dateKey, netEok)), ...novemberRecords(), ...TODAY_RECORDS.map((record) => [TODAY, record] as const)]
  for (const [dateKey, record] of entries) (days[dateKey] ??= []).push(record)
  return days
})()

/** 세나(297)의 몬스터파크 핸즈 2시간. 메획 165 로 센 메소이고, 가격을 안 적은 조각 52개는 보관에 들었다. 수입 고치기와 핸즈를 보이는 장면만 쓰고 장부에는 없다 */
export const HANDS_HUNT = incomeOf(SENA, {
  id: '0a7e4c1b-93d2-4f68-b5a0-7c2e9d1f3b84',
  earnedOn: TODAY,
  category: 'hunting',
  mesoAmount: handsMesoOf({ characterLevel: SENA.level, hours: 2, mesoRatePercent: 165, earnedOn: TODAY }),
  hunt: { mode: 'hands', characterLevel: SENA.level, hours: 2, mesoRate: 165, fragments: 52, fragmentPrice: null },
  recordedAt: '2026-11-26T10:30:00.000Z',
})

/** 그날 기록에 핸즈 사냥 하나를 더한 장부. 통계 사냥 수입 카드의 `핸즈 n시간` 을 보이는 장면이 쓴다 */
export const HANDS_LEDGER_DAYS: DaysByDate = { ...LEDGER_DAYS, [TODAY]: [...(LEDGER_DAYS[TODAY] ?? []), HANDS_HUNT] }

/** 11월 25일 헥사 강화 뒤에 강은호에게 남은 조각. Figma 사냥 카드의 `보유 조각 845개` 에서 26일 사냥의 조각을 뺀 수다 */
const HELD_BEFORE_TODAY = 845 - (HUNT.record.hunt?.fragments ?? 0)

/** 조각 장부. 사냥마다 보관한 조각이 들고, 11월 25일 헥사 강화가 강은호의 `HELD_BEFORE_TODAY` 개만 남기고 쓴다 */
export const FRAGMENT_MOVES: readonly StoredFragmentMove[] = (() => {
  const hunts = [...NOVEMBER_HUNTS, [TODAY, HUNT] as const].map(([dateKey, { record }]): StoredFragmentMove => ({
    entryId: record.id,
    ocid: record.ocid ?? '',
    kind: 'hunt',
    date: dateKey,
    delta: record.hunt?.fragments ?? 0,
  }))
  const hexa = DEMO_CHARACTERS.flatMap((character): StoredFragmentMove[] => {
    const gained = hunts.filter((move) => move.ocid === character.ocid && move.date < TODAY).reduce((sum, move) => sum + move.delta, 0)
    const used = gained - (character === KANG_EUNHO ? HELD_BEFORE_TODAY : 0)
    return used > 0 ? [{ entryId: `ledger-hexa-${character.ocid}`, ocid: character.ocid, kind: 'hexa', date: novemberDay(25), delta: -used }] : []
  })
  return [...hunts, ...hexa]
})()
