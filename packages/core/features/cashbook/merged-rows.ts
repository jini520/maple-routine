/**
 * 하루 목록에서 손으로 적은 기록을 같은 주인 · 같은 분류마다 한 줄로 합치는 일.
 *
 * 기록 원장(`ledgerDays`)은 그대로 기록마다 하나다. today · 통계가 같은 원장을 읽기 때문이다.
 */
import { getAssetImage } from '../../lib/assets/asset-lookup'
import { cashbookCategoryOf, type IncomeCategoryKey, type SpendCategoryKey } from '../../lib/cashbook/categories'
import type { ImageAssetRef } from '../../types/image-asset'
import { isManualRecord, recordMesoOf, type DayRecord, type ManualDayRecord, type RecordCard } from './records'
import { recordIconOf } from './row-icon'

/** 그림을 분류 카드가 아니라 가장 비싼 기록의 아이템에서 고르는 분류. 셋 다 기록마다 다른 아이템을 사고판다 */
const PRICED_ICON_CATEGORIES: ReadonlySet<string> = new Set(['spend:item_purchase', 'income:item_sale', 'income:hunt_loot_sale'])

/** 같은 날 · 같은 주인 · 같은 분류의 손입력 기록 둘 이상을 묶은 줄. */
export interface MergedDayRow {
  kind: 'merged'
  /** 묶인 기록의 종류. 수입과 지출에 같은 분류 key(`etc`)가 있어 분류와 함께 가른다 */
  recordKind: ManualDayRecord['kind']
  category: IncomeCategoryKey | SpendCategoryKey
  /** 캐릭터 기록은 ocid, 메이플 ID 기록은 `account:<메이플 ID>`. ocid 에는 `:` 가 없어 둘이 겹치지 않는다 */
  owner: string
  /** 캐릭터 이름이거나 메이플 ID 기록이면 그 ID 의 이름 */
  characterName: string
  /** 적은 순 */
  records: readonly ManualDayRecord[]
}

export type DayRow = DayRecord | MergedDayRow

interface MergeTarget {
  key: string
  owner: string
  entry: ManualDayRecord
}

function mergeTargetOf(entry: DayRecord): MergeTarget | null {
  if (!isManualRecord(entry)) return null
  const { ocid, accountId, category, cashAmount } = entry.record
  const owner = ocid ?? (accountId === undefined ? null : `account:${accountId}`)
  // 캐릭터도 메이플 ID 도 없는 옛 기록은 누구 것인지 몰라 묶지 않는다.
  if (owner === null) return null
  // 키가 없는 부계정의 기록은 흐리게 따로 서야 누르면 모달이 뜬다. 합친 줄에 들면 합친 금액에 섞인다.
  if (entry.keyLostMapleId !== undefined) return null
  // 캐시는 메소로 바꾸지 않아 메소 기록과 금액을 더할 수 없다.
  if (cashAmount !== null) return null
  return { key: `${entry.kind}:${category}:${owner}`, owner, entry }
}

function byRecordedAt(left: ManualDayRecord, right: ManualDayRecord): number {
  return left.record.recordedAt.localeCompare(right.record.recordedAt)
}

/**
 * 묶을 기록을 합친 줄로 바꾼 그날 줄. 묶음이 한 건이면 그 줄 그대로다.
 *
 * 합친 줄의 자리는 묶인 기록 가운데 가장 먼저 적은 기록의 자리.
 */
export function mergeDayRows(records: readonly DayRecord[]): DayRow[] {
  const groups = new Map<string, ManualDayRecord[]>()
  for (const entry of records) {
    const target = mergeTargetOf(entry)
    if (target === null) continue
    const group = groups.get(target.key)
    if (group === undefined) groups.set(target.key, [target.entry])
    else group.push(target.entry)
  }
  for (const group of groups.values()) group.sort(byRecordedAt)

  const rows: DayRow[] = []
  for (const entry of records) {
    const target = mergeTargetOf(entry)
    const group = target === null ? undefined : groups.get(target.key)
    if (target === null || group === undefined || group.length < 2) {
      rows.push(entry)
      continue
    }
    const [first] = group
    if (first !== entry) continue
    rows.push({
      kind: 'merged',
      recordKind: first.kind,
      category: first.record.category,
      owner: target.owner,
      characterName: first.characterName,
      records: group,
    })
  }
  return rows
}

/** 펼침 상태가 쓰는 줄의 신원. 기록 줄의 신원(기록 `id`)과 겹치지 않는다. */
export function mergedRowKeyOf(row: MergedDayRow): string {
  return `merged:${row.recordKind}:${row.category}:${row.owner}`
}

/** 첫 줄은 기록 줄과 같은 `주인 · 분류 카드 제목`, 둘째 줄은 묶인 건수. */
export function mergedRowCardOf(row: MergedDayRow): RecordCard {
  const title = cashbookCategoryOf(row.recordKind, row.category)?.cardTitle ?? row.category
  return {
    title: row.characterName === '' ? title : `${row.characterName} · ${title}`,
    detail: `${row.records.length}건`,
  }
}

export function mergedRowMesoOf(row: MergedDayRow): number {
  return row.records.reduce((sum, entry) => sum + recordMesoOf(entry), 0)
}

/**
 * 합친 줄의 왼쪽 그림. 없으면 `null` 이고 화면이 수입 · 지출 표식을 그린다.
 *
 * 분류 카드의 그림이다. 아이템 구매 · 아이템 판매 · 사냥 전리품 판매만 금액이 큰 기록부터(같으면 먼저 적은 기록부터) 보아 그림이
 * 있는 첫 아이템의 그림이다. 셋은 기록마다 다른 아이템을 사고팔아, 분류 카드의 그림을 쓰면 그 아이템을 사고판 기록으로 읽힌다.
 */
export function mergedRowIconOf(row: MergedDayRow): ImageAssetRef | null {
  if (!PRICED_ICON_CATEGORIES.has(`${row.recordKind}:${row.category}`)) {
    return getAssetImage(cashbookCategoryOf(row.recordKind, row.category)?.iconAssetId)
  }
  const byPrice = [...row.records].sort((left, right) => recordMesoOf(right) - recordMesoOf(left) || byRecordedAt(left, right))
  for (const entry of byPrice) {
    const icon = recordIconOf(entry)
    if (icon !== null) return icon
  }
  return null
}
