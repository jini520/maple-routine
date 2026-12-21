/**
 * 화면이 쓰는 기록 모양(`SpendRecord` · `IncomeRecord`)과 가계부 기록 표 일곱의 행을 서로 옮기는 자리.
 *
 * 저장 함수(`spend.ts` · `income.ts`)와 버전 15 이관(`sqlite/migrations.ts`)이 같은 변환을 쓴다. DB 를 안 열어서
 * 이관이 이것을 읽어도 순환이 안 생긴다.
 */
import { SPEND_FORM_KEYS, type IncomeCategoryKey, type ItemKindKey, type SpendCategoryKey } from '../lib/cashbook/categories'
import { sortHuntCores } from '../lib/cashbook/hunting-grounds'
import { UNION_TIERS, type HuntCoreAmount, type UnionTier } from '../lib/cashbook/hunting-meso'
import type { FeePercent } from '../lib/cashbook/item-split'
import { spendItemOf } from '../lib/cashbook/spend-catalog'
import { EMPTY_ITEM, type EntryHunt, type EntryItem, type StoredEntry } from './cashbook-entries'
import type { HuntingIncomeDetail, IncomeRecord } from './income'
import type { SpendHexa, SpendRecord } from './spend'

/**
 * 금액 하나를 가중치대로 나눈다. 버린 나머지는 첫 몫에 붙여 합이 원래 값과 같다.
 *
 * 가중치가 하나라도 0 이하이면 전부 첫 몫이다. 단가를 모르는 항목에 몫을 지어내지 않는다.
 */
export function splitAmount(amount: number | null, weights: readonly number[]): Array<number | null> {
  if (amount === null) return weights.map(() => null)
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  if (weights.length === 1 || total <= 0 || weights.some((weight) => weight <= 0)) {
    return weights.map((_, index) => (index === 0 ? amount : 0))
  }
  const parts = weights.map((weight) => Math.floor((amount * weight) / total))
  parts[0] = parts[0]! + amount - parts.reduce((sum, part) => sum + part, 0)
  return parts
}

/** 기록 → 품목. 에픽던전 리워드는 형태 차례대로 형태마다 품목 하나이고 금액은 그 단계의 단가로 나눈다. */
export function spendItemsOf(record: SpendRecord): EntryItem[] {
  const base: EntryItem = {
    ...EMPTY_ITEM,
    itemKindKey: record.itemKind,
    quantity: record.quantity,
    fromLevel: record.levelFrom,
    toLevel: record.levelTo,
    amountMeso: record.mesoAmount,
    tariffMeso: record.tariffMeso,
    amountPoint: record.pointAmount,
    pointPer100mMeso: record.pointPer100mMeso,
    mesoMarketFeePercent: record.mesoMarketFeePercent,
    amountCash: record.cashAmount,
    fragmentCount: record.hexa?.fragmentCount ?? null,
    untradableFragmentCount: record.hexa?.untradableFragmentCount ?? null,
    fragmentPriceMeso: record.hexa?.fragmentPrice ?? null,
    hexaActivation: record.hexa?.activation ?? null,
    hexaUseStorage: record.hexa?.useStorage ?? null,
    hexaStorageAsSpend: record.hexa?.storageAsSpend ?? null,
    inventoryItemId: record.inventoryItemId ?? null,
    ringLevel: record.ringLevel ?? null,
  }
  const forms = SPEND_FORM_KEYS.filter((form) => record.formItemKeys?.[form] !== undefined)
  if (forms.length === 0) {
    return [{ ...base, itemKey: record.itemKey, itemName: record.itemKey === null ? record.item : null }]
  }
  const keys = forms.map((form) => record.formItemKeys![form]!)
  const weights = keys.map((key) => spendItemOf(key)?.unitPrice ?? 0)
  const meso = splitAmount(record.mesoAmount, weights)
  const tariff = splitAmount(record.tariffMeso, weights)
  const point = splitAmount(record.pointAmount, weights)
  const cash = splitAmount(record.cashAmount, weights)
  return forms.map((form, index) => ({
    ...base,
    itemKey: keys[index]!,
    formKey: form,
    amountMeso: meso[index]!,
    tariffMeso: tariff[index]!,
    amountPoint: point[index]!,
    amountCash: cash[index]!,
  }))
}

/** 기록의 메이플 ID 칸. 메이플 ID 기록에만 붙인다. 캐릭터 기록과 옛 기록은 칸이 없어 모양이 그대로다. */
function accountIdField(accountId: string | null): { accountId?: string } {
  return accountId === null ? {} : { accountId }
}

/** 저장할 메모. 앞뒤 공백을 걷고, 남는 글자가 없으면 메모가 없는 것이다. */
function storedMemoOf(memo: string | undefined): string | null {
  const trimmed = memo?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

/** 읽은 기록의 메모 칸. 메모가 없는 기록은 칸이 없다. */
function memoField(memo: string | null): { memo?: string } {
  return memo === null ? {} : { memo }
}

export function spendEntryOf(record: SpendRecord): StoredEntry {
  return {
    head: {
      id: record.id,
      ocid: record.ocid,
      accountId: record.accountId ?? null,
      entryType: 'spend',
      categoryKey: record.category,
      entryDate: record.spentOn,
      memo: storedMemoOf(record.memo),
      worldKey: null,
      createdAt: record.recordedAt,
    },
    items: spendItemsOf(record),
    hunt: null,
    transfer: record.transfer ?? null,
    exchange: record.exchange ?? null,
    fragmentUses: record.hexa?.storageUses ?? [],
    otherFragmentUses: record.hexa?.otherUse === undefined ? [] : [record.hexa.otherUse],
  }
}

/** 품목 칸 하나의 합. 전부 비면 `null` 이다. 0 과 빈 칸이 갈린다. */
function sumOf(items: readonly EntryItem[], pick: (item: EntryItem) => number | null): number | null {
  const values = items.map(pick).filter((value): value is number => value !== null)
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0)
}

/** 필요 조각 · 교환 불가 칸이 있어야 헥사 기록이다. 개당 가격은 곱할 개수가 없으면 비어 있다. */
function hexaOf(item: EntryItem, uses: StoredEntry['fragmentUses'], otherUses: StoredEntry['otherFragmentUses']): SpendHexa | null {
  if (item.fragmentCount === null || item.untradableFragmentCount === null) return null
  const otherUse = otherUses[0]
  return {
    fragmentCount: item.fragmentCount,
    untradableFragmentCount: item.untradableFragmentCount,
    fragmentPrice: item.fragmentPriceMeso,
    activation: item.hexaActivation,
    useStorage: item.hexaUseStorage === true,
    storageAsSpend: item.hexaStorageAsSpend === true,
    storageUses: uses,
    ...(otherUse === undefined ? {} : { otherUse }),
  }
}

export function spendRecordOf(entry: StoredEntry): SpendRecord {
  const first = entry.items[0]!
  const forms = entry.items.filter((item) => item.formKey !== null && item.itemKey !== null)
  return {
    id: entry.head.id,
    ocid: entry.head.ocid,
    ...accountIdField(entry.head.accountId),
    spentOn: entry.head.entryDate,
    category: entry.head.categoryKey as SpendCategoryKey,
    item: first.itemName,
    itemKey: forms.length > 0 ? null : first.itemKey,
    formItemKeys: forms.length > 0 ? Object.fromEntries(forms.map((item) => [item.formKey!, item.itemKey!])) : null,
    itemKind: first.itemKindKey as ItemKindKey | null,
    levelFrom: first.fromLevel,
    levelTo: first.toLevel,
    quantity: first.quantity,
    mesoAmount: sumOf(entry.items, (item) => item.amountMeso),
    tariffMeso: sumOf(entry.items, (item) => item.tariffMeso),
    pointAmount: sumOf(entry.items, (item) => item.amountPoint),
    pointPer100mMeso: first.pointPer100mMeso,
    mesoMarketFeePercent: first.mesoMarketFeePercent,
    cashAmount: sumOf(entry.items, (item) => item.amountCash),
    hexa: hexaOf(first, entry.fragmentUses, entry.otherFragmentUses),
    recordedAt: entry.head.createdAt,
    ...(first.inventoryItemId === null ? {} : { inventoryItemId: first.inventoryItemId }),
    ...(first.ringLevel === null ? {} : { ringLevel: first.ringLevel }),
    ...(first.hexaCoreId === null ? {} : { hexaCoreId: first.hexaCoreId }),
    ...memoField(entry.head.memo),
    ...(entry.transfer == null ? {} : { transfer: entry.transfer }),
    ...(entry.exchange == null ? {} : { exchange: entry.exchange }),
  }
}

/**
 * 사냥 입력 행 ↔ 한 덩어리. 어느 모양인지는 **칸 셋이 가른다**.
 *
 * `hands_hours` 가 있으면 핸즈, `typed_meso` 가 있으면 수동이고, 둘 다 없는데 `missed_mob_quantity` 가 있으면 계산기다. 셋 다 없으면
 * 계산 입력이 없던 때 적힌 행이라 `null` 이고, 그 행은 수동 입력 폼이 합계를 그대로 받아 연다.
 *
 * **친 메소가 `0` 이어도 수동이다.** 조각만 먹은 사냥이 그렇다. `0` 과 `NULL` 이 갈리는 자리라 `??` 로 접으면 그
 * 행이 계산기 행으로 둔갑한다. 소재 수는 품목의 수량 칸이 든다. 수동 행의 빈 수량 칸은 소재 줄이 생기기 전 행이라 1 로 읽는다.
 */
function huntOf(
  hunt: EntryHunt | null,
  huntCores: readonly HuntCoreAmount[],
  sojae: number | null,
): HuntingIncomeDetail | null {
  if (hunt === null) return null
  // 칸은 낮은 지역의 코어부터 선다. 다른 기기에서 받은 줄은 그 차례가 아닐 수 있다.
  const cores = huntCores.length === 0 ? {} : { cores: sortHuntCores(huntCores) }
  if (hunt.handsHours !== null) {
    return {
      mode: 'hands',
      characterLevel: hunt.characterLevel,
      hours: hunt.handsHours,
      mesoRate: hunt.mesoRate ?? 0,
      fragments: hunt.fragments ?? 0,
      fragmentPrice: hunt.fragmentPrice,
      ...cores,
    }
  }
  if (hunt.typedMeso !== null) {
    return {
      mode: 'manual',
      typedMeso: hunt.typedMeso,
      sojae: sojae ?? 1,
      fragments: hunt.fragments ?? 0,
      fragmentPrice: hunt.fragmentPrice,
      ...cores,
    }
  }
  if (hunt.missedMobs === null) return null
  return {
    mode: 'calculator',
    characterLevel: hunt.characterLevel,
    missedMobs: hunt.missedMobs,
    boosts: hunt.boosts === null || hunt.boosts === '' ? [] : hunt.boosts.split(','),
    sojae: sojae ?? 0,
    fragments: hunt.fragments ?? 0,
    // `0` 으로 접지 않는다. 0 은 0 메소에 판 것이고 `NULL` 은 보관이다.
    fragmentPrice: hunt.fragmentPrice,
    // **`NULL` 은 메획 칸이 생기기 전 행**이고 0 으로 읽는다. 없는 값을 지어내면 옛 기록의 금액이 지금 세는 값과 안 맞는다.
    mesoRate: hunt.mesoRate ?? 0,
    unionTier: unionTierOf(hunt.unionTier),
    ...cores,
  }
}

function unionTierOf(value: unknown): UnionTier {
  return UNION_TIERS.includes(value as UnionTier) ? (value as UnionTier) : 3
}

/** 한 덩어리 → 사냥 입력 행. **수동 · 핸즈 행은 계산기 칸을 비운다**. 0 을 채우면 놓친 마릿수 0 으로 센 행처럼 읽힌다. */
function huntRowOf(hunt: HuntingIncomeDetail | null): EntryHunt | null {
  if (hunt === null) return null
  if (hunt.mode === 'manual') {
    return {
      characterLevel: null,
      missedMobs: null,
      boosts: null,
      fragments: hunt.fragments,
      fragmentPrice: hunt.fragmentPrice,
      mesoRate: null,
      typedMeso: hunt.typedMeso,
      unionTier: null,
      handsHours: null,
    }
  }
  if (hunt.mode === 'hands') {
    return {
      characterLevel: hunt.characterLevel,
      missedMobs: null,
      boosts: null,
      fragments: hunt.fragments,
      fragmentPrice: hunt.fragmentPrice,
      mesoRate: hunt.mesoRate,
      typedMeso: null,
      unionTier: null,
      handsHours: hunt.hours,
    }
  }
  return {
    characterLevel: hunt.characterLevel,
    missedMobs: hunt.missedMobs,
    boosts: hunt.boosts.join(','),
    fragments: hunt.fragments,
    fragmentPrice: hunt.fragmentPrice,
    mesoRate: hunt.mesoRate,
    typedMeso: null,
    unionTier: hunt.unionTier,
    handsHours: null,
  }
}

export function incomeEntryOf(record: IncomeRecord): StoredEntry {
  // 핸즈는 소재로 세지 않아 품목의 수량 칸이 빈다. 시간은 사냥 입력 표에 든다.
  const sojae = record.hunt == null || record.hunt.mode === 'hands' ? null : record.hunt.sojae
  return {
    head: {
      id: record.id,
      ocid: record.ocid,
      accountId: record.accountId ?? null,
      entryType: 'income',
      categoryKey: record.category,
      entryDate: record.earnedOn,
      memo: storedMemoOf(record.memo),
      worldKey: record.worldKey ?? null,
      createdAt: record.recordedAt,
    },
    items: [
      {
        ...EMPTY_ITEM,
        itemKey: record.itemKey,
        itemName: record.itemKey === null ? record.item : null,
        itemKindKey: record.itemKind,
        // 사냥의 수량은 소재 수다. 그 줄의 단위(소재)를 분류 표가 든다.
        quantity: record.category === 'hunting' ? sojae : record.quantity,
        amountMeso: record.mesoAmount,
        saleFeePercent: record.saleFeePercent,
        saleFeeMeso: record.saleFeeMeso,
        saleFeeAuto: record.saleFeeAuto,
        amountPoint: record.pointAmount,
        pointPer100mMeso: record.pointPer100mMeso,
        amountCash: record.cashAmount,
        inventoryItemId: record.inventoryItemId ?? null,
        ringLevel: record.ringLevel ?? null,
      },
    ],
    hunt: huntRowOf(record.hunt),
    huntCores: (record.hunt?.cores ?? []).filter((core) => core.quantity > 0),
    exchange: record.exchange ?? null,
    fragmentUses: [],
    otherFragmentUses: record.otherFragmentUse === undefined ? [] : [record.otherFragmentUse],
  }
}

export function incomeRecordOf(entry: StoredEntry): IncomeRecord {
  const item = entry.items[0]!
  const hunting = entry.head.categoryKey === 'hunting'
  return {
    id: entry.head.id,
    ocid: entry.head.ocid,
    ...accountIdField(entry.head.accountId),
    earnedOn: entry.head.entryDate,
    category: entry.head.categoryKey as IncomeCategoryKey,
    item: item.itemName,
    itemKey: item.itemKey,
    mesoAmount: item.amountMeso,
    pointAmount: item.amountPoint,
    pointPer100mMeso: item.pointPer100mMeso,
    cashAmount: item.amountCash,
    quantity: hunting ? null : item.quantity,
    itemKind: item.itemKindKey as ItemKindKey | null,
    saleFeePercent: item.saleFeePercent as FeePercent | null,
    saleFeeMeso: item.saleFeeMeso,
    saleFeeAuto: item.saleFeeAuto,
    hunt: huntOf(entry.hunt, entry.huntCores ?? [], hunting ? item.quantity : null),
    recordedAt: entry.head.createdAt,
    ...(item.inventoryItemId === null ? {} : { inventoryItemId: item.inventoryItemId }),
    ...(item.ringLevel === null ? {} : { ringLevel: item.ringLevel }),
    ...(entry.otherFragmentUses[0] === undefined ? {} : { otherFragmentUse: entry.otherFragmentUses[0] }),
    ...(entry.head.worldKey === null ? {} : { worldKey: entry.head.worldKey }),
    ...memoField(entry.head.memo),
    ...(entry.exchange == null ? {} : { exchange: entry.exchange }),
  }
}

