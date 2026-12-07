import {
  allocateHexaStorage,
  findHexaCore,
  findHexaCoreById,
  hexaFragmentsBetween,
  hexaPricedFragments,
  hexaSkillRecordName,
  hexaSpendMeso,
  type HexaStorages,
} from '../../lib/cashbook/hexa-matrix'
import type { SpendHexa, SpendRecord } from '../../storage/spend'

/** 레벨 범위를 넓혀 합칠 수 있는 헥사 스킬 기록인가. 헥사 스탯은 레벨이 없고 조각을 직접 친 값이라 다시 셀 표가 없다. */
export function isMergeableHexaSkill(record: SpendRecord): boolean {
  return (
    record.category === 'hexa_matrix' &&
    record.hexa !== null &&
    record.hexa.activation === null &&
    record.ocid !== null &&
    record.itemKey !== null &&
    record.levelFrom !== null &&
    record.levelTo !== null
  )
}

/** 같은 묶음인가. 같은 날 · 같은 캐릭터 · 같은 코어의 헥사 스킬 기록이다. */
export function isSameHexaCoreDay(a: SpendRecord, b: SpendRecord): boolean {
  return isMergeableHexaSkill(a) && isMergeableHexaSkill(b) && a.spentOn === b.spentOn && a.ocid === b.ocid && a.itemKey === b.itemKey
}

/** 합친 기록과 함께 지울 기록 id. */
export interface HexaMergePlan {
  /** 묶음에서 가장 먼저 적은 기록의 `id` · 저장 시각에 합친 값을 담은 기록 */
  readonly keep: SpendRecord
  readonly removeIds: readonly string[]
}

const byRecordedAt = (a: SpendRecord, b: SpendRecord): number => a.recordedAt.localeCompare(b.recordedAt)

/**
 * 같은 날 · 같은 캐릭터 · 같은 코어의 헥사 스킬 기록을 기록 하나로 합치는 셈. 레벨은 가장 낮은 강화 전부터 가장 높은 강화
 * 후까지이고, 조각은 그 범위를 한 번에 적은 것처럼 비용 표로 다시 센다. 겹쳐 적은 범위를 두 번 세지 않기 위해서다.
 *
 * 다시 셀 수 없으면 `null` 이고 부르는 쪽은 따로 저장한다. 묶을 기록이 없거나, 비용 표가 그 범위를 다 갖지 않거나, 보관을 쓰는데
 * 보관을 못 읽었거나, 곱할 개수가 생겼는데 어느 기록에도 개당 가격이 없을 때다. 0 으로 세우면 거짓 금액이 된다.
 *
 * @param input.record 방금 저장하거나 고친 기록. 개당 가격과 두 체크는 이 기록의 것이다
 * @param input.others 그날 그 캐릭터 · 그 코어의 다른 헥사 스킬 기록
 * @param input.storages 묶음이 가져간 몫을 모두 되돌린 보관. 보관을 안 쓰면 보지 않는다
 * @param input.saved 방금 기록이 표에 이미 있는가(고치기). 새 기록은 표에 없어 남는 기록이 될 수 없다
 */
export function hexaMergePlan(input: {
  record: SpendRecord
  others: readonly SpendRecord[]
  storages: HexaStorages | null
  saved: boolean
}): HexaMergePlan | null {
  const { record, saved } = input
  const others = input.others.filter((each) => each.id !== record.id && isSameHexaCoreDay(each, record))
  const hexa = record.hexa
  if (others.length === 0 || hexa === null || record.itemKey === null) return null

  const group = [record, ...others]
  const from = Math.min(...group.map((each) => each.levelFrom!))
  const to = Math.max(...group.map((each) => each.levelTo!))
  const core = findHexaCoreById(group.find((each) => each.hexaCoreId !== undefined)?.hexaCoreId) ?? findHexaCore(record.itemKey)
  const cost = core === null ? null : hexaFragmentsBetween(core.kind.key, from, to)
  if (cost === null) return null

  const fragments = cost.fragments
  const untradable = Math.min(fragments, group.reduce((sum, each) => sum + (each.hexa?.untradableFragmentCount ?? 0), 0))
  const storages = input.storages
  if (hexa.useStorage && storages === null) return null
  const allocation =
    hexa.useStorage && storages !== null
      ? allocateHexaStorage({ fragments, untradable, other: storages.other, storages: storages.hunts })
      : null
  const taken = allocation?.taken ?? 0
  const takenAsSpend = hexa.useStorage && hexa.storageAsSpend
  const priced = hexaPricedFragments({ fragments, untradable, taken, takenAsSpend })
  const price = priced === 0 ? null : (hexa.fragmentPrice ?? latestPriceOf(others))
  if (priced > 0 && price === null) return null

  const base = (saved ? [...group] : [...others]).sort(byRecordedAt)[0]!
  const merged: SpendHexa = {
    fragmentCount: fragments,
    untradableFragmentCount: untradable,
    fragmentPrice: price,
    activation: null,
    useStorage: hexa.useStorage,
    storageAsSpend: hexa.storageAsSpend,
    storageUses: allocation?.uses ?? [],
    ...(allocation?.otherUse !== undefined ? { otherUse: allocation.otherUse } : {}),
  }
  const keep: SpendRecord = {
    ...record,
    id: base.id,
    recordedAt: base.recordedAt,
    item: hexaSkillRecordName(record.itemKey, from, to),
    levelFrom: from,
    levelTo: to,
    mesoAmount: price === null ? 0 : hexaSpendMeso({ fragments, untradable, price, taken, takenAsSpend }),
    hexa: merged,
  }
  const removeIds = group.filter((each) => each.id !== keep.id && (saved || each !== record)).map((each) => each.id)
  return { keep, removeIds }
}

/** 개당 가격이 있는 가장 나중 기록의 가격. 없으면 `null` 이다. */
function latestPriceOf(records: readonly SpendRecord[]): number | null {
  const priced = records.filter((each) => each.hexa?.fragmentPrice != null).sort((a, b) => byRecordedAt(b, a))
  return priced[0]?.hexa?.fragmentPrice ?? null
}
