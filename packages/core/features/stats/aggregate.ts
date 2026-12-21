/**
 * 통계 화면의 집계. 가계부가 읽은 날짜별 줄(`loadMonthDays`)을 기간 · 캐릭터 · 분류로 접는 순수 함수들.
 *
 * 금액은 가계부의 메소 축(`recordMesoOf`) 그대로다. 같은 기간의 가계부 합계와 통계 합계가 갈리지 않는다.
 */
import { dayTotalsOf, recordMesoOf, type DayRecord } from '../cashbook/records'
import { incomeCategoryNameOf, spendCategoryNameOf } from '../../lib/cashbook/categories'
import { findHuntLoot } from '../../lib/cashbook/hunt-loot'
import { findHuntCore } from '../../lib/cashbook/hunting-grounds'
import { coreSaleFeeOf } from '../../lib/cashbook/hunting-meso'
import { recordedItemNameOf } from '../../lib/item-catalog'
import { findSpendChoice, findSpendRewardChoice, spendGroupOf } from '../../lib/cashbook/spend-catalog'
import { hexaTargetOf } from '../../lib/cashbook/hexa-matrix'
import { balanceOn, type FragmentMove } from '../../lib/cashbook/fragment-ledger'
import { findSymbol } from '../../lib/cashbook/symbol-costs'
import type { IncomeRecord } from '../../storage/income'
import type { SpendRecord } from '../../storage/spend'
import { enhancementCategoryNameOf } from '../../lib/enhancement/categories'
import { bossShortNameOf } from '../../lib/boss/bosses'
import type { BossDifficulty } from '../../types'

export type DaysByDate = Readonly<Record<string, readonly DayRecord[]>>

/** 양끝을 포함하는 날짜 범위(KST `YYYY-MM-DD`). */
export interface StatsRange {
  from: string
  to: string
}

export interface StatsTotals {
  incomeMeso: number
  expenseMeso: number
  netMeso: number
}

export interface CharacterTotals extends StatsTotals {
  /** `ocid:…` 이거나, 메이플 ID 기록이면 `account:…`, 캐릭터에 못 붙은 강화 기록이면 `name:…` */
  key: string
  ocid: string | null
  /** 메이플 ID 줄에만 있다. 그림이 없어 단상 · today 순위에는 서지 않는다. */
  accountId?: string
  name: string
}

export interface CategoryTotal {
  key: string
  name: string
  meso: number
  /**
   * 조각을 누르면 보이는 줄. 큰 순서이고 0 인 줄은 없다. 상위 일곱 뒤는 `그 외 n` 한 줄이다.
   * 없으면 나눌 것이 없는 조각이다(보스 결정석)
   */
  parts?: CategoryTotal[]
}

function isExpense(entry: DayRecord): boolean {
  return entry.kind === 'spend' || entry.kind === 'enhancement'
}

/** 범위의 기록. 이 기기에 쓸 수 있는 키가 없는 부계정의 기록은 가계부 합계처럼 빠진다. */
function entriesBetween(byDate: DaysByDate, range: StatsRange): DayRecord[] {
  return Object.entries(byDate)
    .filter(([dateKey]) => dateKey >= range.from && dateKey <= range.to)
    .flatMap(([, entries]) => entries.filter((entry) => entry.keyLostMapleId === undefined))
}

/** 범위의 수입 · 지출 · 순수익. */
export function totalsBetween(byDate: DaysByDate, range: StatsRange): StatsTotals {
  const { incomeMeso, expenseMeso } = dayTotalsOf(entriesBetween(byDate, range))
  return { incomeMeso, expenseMeso, netMeso: incomeMeso - expenseMeso }
}

/** 기간마다의 합계. 추이 카드의 막대다. */
export function totalsSeries(byDate: DaysByDate, ranges: readonly StatsRange[]): StatsTotals[] {
  return ranges.map((range) => totalsBetween(byDate, range))
}

/** 순수익을 차례로 더한 값. 누적 카드의 선이다. */
export function cumulativeNet(series: readonly StatsTotals[]): number[] {
  let sum = 0
  return series.map((totals) => (sum += totals.netMeso))
}

interface CharacterEntry {
  key: string
  ocid: string | null
  accountId?: string
  name: string
  entry: DayRecord
}

/**
 * 범위의 기록에 캐릭터 key 를 붙인 목록. 캐릭터별 합계와 캐릭터별 분류가 같은 기준으로 나뉘도록 둘이 함께 쓴다.
 *
 * 메이플 ID 기록은 ID 마다 한 줄이다. 강화 기록도 그날 그 이름이었던 캐릭터(ocid)에
 * 붙어 있어, 이름을 바꾼 캐릭터의 줄도 그 캐릭터로 묶인다.
 */
function characterEntriesBetween(byDate: DaysByDate, range: StatsRange): CharacterEntry[] {
  const keyed: CharacterEntry[] = []
  for (const entry of entriesBetween(byDate, range)) {
    const accountId = entry.kind === 'income' || entry.kind === 'spend' ? entry.record.accountId : undefined
    if (accountId !== undefined) {
      keyed.push({ key: `account:${accountId}`, ocid: null, accountId, name: entry.characterName, entry })
      continue
    }
    const ocid = entry.kind === 'income' || entry.kind === 'spend' ? entry.record.ocid : entry.ocid
    if (ocid === null) continue
    keyed.push({ key: `ocid:${ocid}`, ocid, name: entry.characterName, entry })
  }
  return keyed
}

/** 캐릭터별 합계. 순수익이 큰 순서다. 캐릭터를 가르는 기준은 `characterEntriesBetween` 에 있다. */
export function characterTotalsBetween(byDate: DaysByDate, range: StatsRange): CharacterTotals[] {
  const rows = new Map<string, CharacterTotals>()
  for (const { key, ocid, accountId, name, entry } of characterEntriesBetween(byDate, range)) {
    const row = rows.get(key) ?? {
      key,
      ocid,
      ...(accountId === undefined ? {} : { accountId }),
      name,
      incomeMeso: 0,
      expenseMeso: 0,
      netMeso: 0,
    }
    const meso = recordMesoOf(entry)
    if (isExpense(entry)) row.expenseMeso += meso
    else row.incomeMeso += meso
    row.netMeso = row.incomeMeso - row.expenseMeso
    rows.set(key, row)
  }
  return [...rows.values()].sort((left, right) => right.netMeso - left.netMeso)
}

export interface CharacterCategories {
  income: CategoryTotal[]
  expense: CategoryTotal[]
}

/**
 * 캐릭터별 수입 · 지출 분류 합계. key 는 `characterTotalsBetween` 의 key 다. 분류는 수입 내역 · 지출 내역의
 * 조각과 같고, 조각 안의 줄(`parts`)은 안 든다. 큰 순서이고 0 인 분류는 없다.
 */
export function characterCategoriesBetween(byDate: DaysByDate, range: StatsRange): Map<string, CharacterCategories> {
  const sums = new Map<string, { income: Map<string, CategoryTotal>; expense: Map<string, CategoryTotal> }>()
  for (const { key, entry } of characterEntriesBetween(byDate, range)) {
    const character = sums.get(key) ?? { income: new Map(), expense: new Map() }
    const side = isExpense(entry) ? character.expense : character.income
    const { slice } = sliceOf(entry)
    const total = side.get(slice.key) ?? { key: slice.key, name: slice.name, meso: 0 }
    total.meso += recordMesoOf(entry)
    side.set(slice.key, total)
    sums.set(key, character)
  }
  return new Map(
    [...sums].map(([key, sides]) => [
      key,
      { income: sortedNonZero(sides.income.values()), expense: sortedNonZero(sides.expense.values()) },
    ]),
  )
}

/** 결정석과 보스 드롭은 손입력 분류 표에 없다. */
const BOSS_CRYSTAL = { key: 'boss_crystal', name: '보스 결정석' }
const BOSS_DROP = { key: 'boss_drop', name: '보스 드롭' }
/** 사냥과 솔 에르다 조각 · 사냥 전리품 판매는 사냥이 낸 것이라 한 조각이고, 누르면 메소와 아이템으로 나눈다 */
// 이름은 부를 때 분류 표에서 찾는다. 모듈 최상위에서 찾으면 게임 데이터를 받기 전의 빈 이름으로 굳는다.
const hunting = (): { key: string; name: string } => ({ key: 'hunting', name: incomeCategoryNameOf('hunting') })
const HUNTING_MESO = { key: 'hunting_meso', name: '사냥 메소' }
const solErdaFragment = (): { key: string; name: string } => ({
  key: 'sol_erda_fragment',
  name: incomeCategoryNameOf('sol_erda_fragment'),
})
/** 버프 분류의 항목이 선택 목록에서 묶음을 못 찾을 때의 줄 */
const UNKNOWN_BUFF_GROUP = { key: 'buff_etc', name: '기타' }
/** 손으로 친 이름이 없는 기록의 줄 */
const UNNAMED = { key: 'unnamed', name: '이름 없음' }
/** 팝오버에 서는 줄의 상한. 넘는 것은 `그 외 n` 으로 묶는다. 도넛이 조각 넷 뒤를 묶는 것과 같은 어법이다 */
const PART_LIMIT = 7

interface Part {
  key: string
  name: string
  meso: number
}

/**
 * 손으로 친 이름의 줄. 앞뒤 공백과 NFC 만 맞춰 같은 글자끼리 합친다. 다르게 친 것은 다른 줄이고 추정하지
 * 않는다. 비어 있으면 `이름 없음` 이다.
 */
function typedNamePart(name: string | null, meso: number): Part {
  const trimmed = name === null ? '' : name.normalize('NFC').trim()
  return trimmed === '' ? { ...UNNAMED, meso } : { key: `name:${trimmed}`, name: trimmed, meso }
}

/** 선택 목록의 타일 줄. 단계(1단계 · 2단계)와 형태별 항목이 타일 하나로 접힌다. 목록에서 못 찾으면 친 이름이다. */
function tilePart(record: SpendRecord, meso: number): Part {
  const found = record.itemKey === null ? null : findSpendChoice(record.category, record.itemKey)
  const choice = found?.choice ?? findSpendRewardChoice(record.category, record.formItemKeys)?.choice ?? null
  return choice === null ? typedNamePart(record.item, meso) : { key: `tile:${choice.key}`, name: choice.label, meso }
}

/** 심볼 강화의 줄. 심볼 표에서 못 찾으면 친 이름이다. */
function symbolPart(record: SpendRecord, meso: number): Part {
  const symbol = findSymbol(record.itemKey)?.symbol
  return symbol === undefined ? typedNamePart(record.item, meso) : { key: `symbol:${symbol.key}`, name: symbol.name, meso }
}

/** 헥사 매트릭스의 줄. 헥사 스킬은 코어, 헥사 스탯은 스탯이다. 표에서 못 찾으면 친 이름이다. */
function hexaPart(record: SpendRecord, meso: number): Part {
  const target = hexaTargetOf(record.itemKey, record.hexa?.activation != null)
  return target === null ? typedNamePart(record.item, meso) : { ...target, meso }
}

/**
 * 사냥 기록 하나의 사냥 메소와 조각 · 코어 판매 대금. 수입 내역의 사냥 조각과 사냥 수입 카드가 함께 쓰는 나눔.
 *
 * 기록 금액에는 수수료를 뗀 판매 값이 들어 있어서 수수료도 함께 빼야 한다. 떼기 전 값을 빼면 사냥 메소가 수수료만큼 작다. 기록에는 뗀
 * 수수료의 합만 남아, 코어마다 저장한 요율로 다시 세고 나머지를 조각 몫으로 본다.
 *
 * @param meso 그 기록의 금액(`recordMesoOf`)
 */
function huntSplitOf(
  record: IncomeRecord,
  meso: number,
): { huntMeso: number; fragmentSaleMeso: number; coreSales: { itemId: string; meso: number }[] } {
  const hunt = record.hunt
  let coreFee = 0
  const coreSales = (hunt?.cores ?? []).flatMap((core) => {
    if (core.price === null) return []
    const fee = coreSaleFeeOf(core, record.saleFeePercent)
    coreFee += fee
    return [{ itemId: core.itemId, meso: core.quantity * core.price - fee }]
  })
  const fragmentSaleMeso =
    hunt === null || hunt.fragmentPrice === null ? 0 : hunt.fragments * hunt.fragmentPrice - ((record.saleFeeMeso ?? 0) - coreFee)
  return { huntMeso: coreSales.reduce((rest, sale) => rest - sale.meso, meso - fragmentSaleMeso), fragmentSaleMeso, coreSales }
}

/** 사냥 조각 안의 전리품 한 줄. 사냥하면서 바로 판 코어와 사냥 전리품 판매의 같은 코어가 한 줄로 합쳐진다. */
function lootPart(itemKey: string | null, meso: number): Part {
  return { key: `hunt_loot:${itemKey ?? ''}`, name: findHuntLoot(itemKey)?.name ?? incomeCategoryNameOf('hunt_loot_sale'), meso }
}

/**
 * 한 줄이 드는 조각과, 그 조각 안에서 나눠 보일 줄들의 몫. 보스 결정석만 줄이 없다. 아래 보스별 수익 카드가
 * 보스 · 난이도로 이미 나눈다.
 *
 * 줄의 축은 분류마다 하나다. 보스 드롭은 아이템, 강화는 장비, 컨텐츠 · 이벤트·BM · 주문서는 선택 목록의 타일,
 * 버프는 묶음, 심볼 강화는 심볼, 헥사 매트릭스는 코어 · 스탯, 아이템 판매 · 구매 · 기타는 친 이름, 사냥은 메소와 조각 · 전리품이다.
 */
function sliceOf(entry: DayRecord): { slice: { key: string; name: string }; parts: Part[] } {
  const meso = recordMesoOf(entry)
  switch (entry.kind) {
    case 'bossCrystal':
      return { slice: BOSS_CRYSTAL, parts: [] }
    case 'dropSale':
      return {
        slice: BOSS_DROP,
        parts: entry.items.map((item) => ({
          key: `item:${item.itemKey ?? item.itemName}`,
          name: item.itemName,
          meso: item.payoutMeso,
        })),
      }
    case 'enhancement':
      return {
        slice: { key: `enhancement:${entry.category}`, name: enhancementCategoryNameOf(entry.category) },
        parts: entry.items.map((item) => ({
          key: `equipment:${item.itemKey ?? item.targetItem}`,
          name: item.targetItem,
          meso: item.costMeso,
        })),
      }
    case 'income': {
      const { category } = entry.record
      if (category === 'sol_erda_fragment') return { slice: hunting(), parts: [{ ...solErdaFragment(), meso }] }
      if (category === 'hunt_loot_sale') return { slice: hunting(), parts: [lootPart(entry.record.itemKey, meso)] }
      if (category === 'hunting') {
        const { huntMeso, fragmentSaleMeso, coreSales } = huntSplitOf(entry.record, meso)
        return {
          slice: hunting(),
          parts: [
            { ...HUNTING_MESO, meso: huntMeso },
            { ...solErdaFragment(), meso: fragmentSaleMeso },
            ...coreSales.map((sale) => lootPart(findHuntCore(sale.itemId)?.key ?? null, sale.meso)),
          ],
        }
      }
      return {
        slice: { key: category, name: incomeCategoryNameOf(category) },
        parts: [typedNamePart(recordedItemNameOf(entry.record.item, entry.record.itemKey), meso)],
      }
    }
    case 'spend': {
      const { category, itemKey } = entry.record
      const slice = { key: category, name: spendCategoryNameOf(category) }
      switch (category) {
        case 'buff':
          return { slice, parts: [{ ...(spendGroupOf(category, itemKey) ?? UNKNOWN_BUFF_GROUP), meso }] }
        case 'content':
        case 'event_bm':
        case 'scroll':
          return { slice, parts: [tilePart(entry.record, meso)] }
        case 'symbol':
          return { slice, parts: [symbolPart(entry.record, meso)] }
        case 'hexa_matrix':
          return { slice, parts: [hexaPart(entry.record, meso)] }
        case 'item_purchase':
          return { slice, parts: [typedNamePart(recordedItemNameOf(entry.record.item, entry.record.itemKey), meso)] }
        // 두 시트의 기록은 `etc` 로 저장해서 이 분류 key 로는 안 온다. 기타처럼 적힌 이름으로 센다.
        case 'etc':
        case 'boss_income_transfer':
        case 'meso_market_exchange':
          return { slice, parts: [typedNamePart(entry.record.item, meso)] }
      }
    }
  }
}

/** 상위 일곱과 `그 외 n`. 남는 것이 하나면 묶지 않는다. 도넛의 조각 규칙과 같다. */
function capParts(parts: CategoryTotal[]): CategoryTotal[] {
  if (parts.length <= PART_LIMIT + 1) return parts
  const rest = parts.slice(PART_LIMIT)
  return [
    ...parts.slice(0, PART_LIMIT),
    { key: 'rest', name: `그 외 ${rest.length}`, meso: rest.reduce((sum, part) => sum + part.meso, 0) },
  ]
}

function sortedNonZero(totals: Iterable<CategoryTotal>): CategoryTotal[] {
  return [...totals].filter((total) => total.meso !== 0).sort((left, right) => right.meso - left.meso)
}

/** 수입 또는 지출의 분류별 합계. 큰 순서이고 0 인 분류는 없다. */
export function categoryTotalsBetween(
  byDate: DaysByDate,
  range: StatsRange,
  side: 'income' | 'expense',
): CategoryTotal[] {
  const totals = new Map<string, CategoryTotal>()
  const partsBySlice = new Map<string, Map<string, CategoryTotal>>()
  for (const entry of entriesBetween(byDate, range)) {
    if (isExpense(entry) !== (side === 'expense')) continue
    const { slice, parts } = sliceOf(entry)
    const total = totals.get(slice.key) ?? { ...slice, meso: 0 }
    total.meso += recordMesoOf(entry)
    totals.set(slice.key, total)
    if (parts.length === 0) continue
    const sliceParts = partsBySlice.get(slice.key) ?? new Map<string, CategoryTotal>()
    for (const part of parts) {
      const sum = sliceParts.get(part.key) ?? { key: part.key, name: part.name, meso: 0 }
      sum.meso += part.meso
      sliceParts.set(part.key, sum)
    }
    partsBySlice.set(slice.key, sliceParts)
  }
  for (const [key, parts] of partsBySlice) totals.get(key)!.parts = capParts(sortedNonZero(parts.values()))
  return sortedNonZero(totals.values())
}

/** 사냥 수입 카드의 값. 보유 조각은 조각 장부에서, 나머지는 그 기간의 사냥 · 정산 · 사냥 전리품 판매 기록에서 센다. */
export interface HuntTotals {
  /** 사냥 · 정산 · 사냥 전리품 판매 기록이 하나라도 있나. 없으면 카드가 빈 문구를 적는다 */
  recorded: boolean
  /** 사냥 기록의 소재 수 합. 계산기 전 기록은 1소재다 */
  sojae: number
  /** 계산기로 적지 않은 사냥 기록의 수. 직접 입력 기록과 계산기 전 기록이고, 이 기록의 소재도 `sojae` 에 든다 */
  manualCount: number
  /** 핸즈로 적은 사냥 기록의 시간 합. 핸즈 기록은 소재 합과 직접 입력 건수에 들지 않는다 */
  handsHours: number
  /** 사냥 기록의 조각 수 합. 그 자리에서 판 조각과 보관한 조각 모두 */
  fragments: number
  /** 기간의 마지막 날 캐릭터마다 들고 있는 조각의 합. 0 아래인 캐릭터는 0 이다 */
  heldFragments: number
  huntMeso: number
  /** 그 기간에 판 조각의 돈. 사냥 기록에서 그 자리에서 판 대금(수수료를 뗀 값)과 정산 */
  fragmentSaleMeso: number
  lootSaleMeso: number
  totalMeso: number
}

/**
 * 소재 줄 오른쪽 글자. 소재 합에 들지 않는 기록을 적는다. 0 인 쪽은 빠지고, 둘 다 0 이면 빈 글자다
 * @example sojaeNoteOf(totals) // '직접 입력 12건 · 핸즈 6시간'
 */
export function sojaeNoteOf(totals: Pick<HuntTotals, 'manualCount' | 'handsHours'>): string {
  const parts: string[] = []
  if (totals.manualCount !== 0) parts.push(`직접 입력 ${totals.manualCount.toLocaleString()}건`)
  if (totals.handsHours !== 0) parts.push(`핸즈 ${totals.handsHours.toLocaleString()}시간`)
  return parts.join(' · ')
}

/**
 * 범위의 사냥 수입. 조각은 기간 흐름으로 센다. 장부는 어느 사냥의 조각이 언제 팔렸는지 몰라서, 그 기간에 판 돈과 기간 끝에
 * 들고 있는 개수를 적는다.
 *
 * @param moves 모든 캐릭터의 조각 장부
 */
export function huntTotalsBetween(
  byDate: DaysByDate,
  range: StatsRange,
  moves: readonly (FragmentMove & { ocid: string })[],
): HuntTotals {
  const totals: HuntTotals = {
    recorded: false,
    sojae: 0,
    manualCount: 0,
    handsHours: 0,
    fragments: 0,
    heldFragments: 0,
    huntMeso: 0,
    fragmentSaleMeso: 0,
    lootSaleMeso: 0,
    totalMeso: 0,
  }
  for (const entry of entriesBetween(byDate, range)) {
    if (entry.kind !== 'income') continue
    const { record } = entry
    if (record.category === 'hunt_loot_sale') {
      totals.recorded = true
      totals.lootSaleMeso += recordMesoOf(entry)
      continue
    }
    if (record.category === 'sol_erda_fragment') {
      totals.recorded = true
      totals.fragmentSaleMeso += recordMesoOf(entry)
      continue
    }
    if (record.category !== 'hunting') continue
    totals.recorded = true
    const { hunt } = record
    if (hunt?.mode === 'hands') {
      totals.handsHours += hunt.hours
    } else {
      // 계산기 전 기록은 소재 수를 몰라 하루 목록처럼 1소재로 센다.
      totals.sojae += hunt?.sojae ?? 1
      if (hunt?.mode !== 'calculator') totals.manualCount += 1
    }
    totals.fragments += hunt?.fragments ?? 0
    const { huntMeso, fragmentSaleMeso, coreSales } = huntSplitOf(record, recordMesoOf(entry))
    totals.huntMeso += huntMeso
    totals.fragmentSaleMeso += fragmentSaleMeso
    for (const sale of coreSales) totals.lootSaleMeso += sale.meso
  }
  totals.totalMeso = totals.huntMeso + totals.fragmentSaleMeso + totals.lootSaleMeso
  // 0 아래인 캐릭터를 더하면 옛 기록 때문에 다른 캐릭터의 개수가 깎인다
  for (const ocid of new Set(moves.map((move) => move.ocid))) {
    const held = balanceOn(moves.filter((move) => move.ocid === ocid), range.to)
    totals.heldFragments += Math.max(held, 0)
  }
  return totals
}

export interface BossTotal {
  /** 난이도별은 `보스 key|난이도`, 보스별은 보스 key */
  key: string
  bossKey: string
  /** 표의 `alias` */
  name: string
  /** 보스별로 합치면 `null` */
  difficulty: BossDifficulty | null
  meso: number
  /** 처치 횟수. 캐릭터마다 센다 */
  count: number
}

/** 보스별 내 몫 결정석과 처치 횟수. 큰 순서다. `boss` 는 난이도를 합친다. */
export function bossTotalsBetween(byDate: DaysByDate, range: StatsRange, mode: 'difficulty' | 'boss'): BossTotal[] {
  const totals = new Map<string, BossTotal>()
  for (const entry of entriesBetween(byDate, range)) {
    if (entry.kind !== 'bossCrystal') continue
    for (const boss of entry.bosses) {
      const key = mode === 'boss' ? boss.bossKey : `${boss.bossKey}|${boss.difficulty}`
      const total = totals.get(key) ?? {
        key,
        bossKey: boss.bossKey,
        name: bossShortNameOf(boss.bossKey, boss.bossName),
        difficulty: mode === 'boss' ? null : boss.difficulty,
        meso: 0,
        count: 0,
      }
      total.meso += boss.payoutMeso
      total.count += 1
      totals.set(key, total)
    }
  }
  return [...totals.values()].sort((left, right) => right.meso - left.meso)
}
