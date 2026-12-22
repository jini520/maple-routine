/**
 * 사냥 전리품 판매 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다. 맨 위 `분류` 로 조각 · 코어 · 소비 · 이벤트
 * 칸을 가른다.
 *
 * | 분류 | 아이템 | 치는 것 | 수수료 |
 * |---|---|---|---|
 * | 조각 | 솔 에르다 조각 | 개당 가격 · 개수(보유까지) | 뗀다 |
 * | 코어 | 보관한 어센틱코어 | 아이템마다 개당 가격 · 개수(보유까지) | 뗀다 |
 * | 소비 | NPC 가격이 정해진 아이템 | 개수 | 없다 |
 * | 이벤트 | 기간 안의 이벤트 아이템 | 아이템마다 개당 가격 · 개수 | 뗀다 |
 *
 * 소비 · 이벤트 아이템은 서버 전리품 표가, 코어는 서버의 사냥 지역 줄이 정한다. 한 번에 여러 아이템을 치고 저장은 아이템마다 한 줄이다. 한
 * 줄로 묶으면 통계와 하루 상세에서 아이템별 수익을 못 나눈다. 조각 칸은 옛 조각 정산 그대로 `sol_erda_fragment` 한 줄이다.
 */
import { useEffect, useState } from 'react'

import { COUNT_QUICK_ADDS } from '../../constants/domain/quick-adds'
import { cashbookCategoryOf } from '../../lib/cashbook/categories'
import { findHuntLoot, huntLootOn, type HuntLoot, type HuntLootKind } from '../../lib/cashbook/hunt-loot'
import { huntCores } from '../../lib/cashbook/hunting-grounds'
import { netProceedsMeso } from '../../lib/cashbook/item-split'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import type { IncomeDraft } from './records'
import { useSaleFeeChoice } from './sale-fee-choice'

/** 분류 칸의 차례 */
const HUNT_LOOT_KINDS = ['fragment', 'core', 'consumable', 'event'] as const satisfies readonly HuntLootKind[]

/** 분류 칸의 이름 */
export const HUNT_LOOT_KIND_NAMES: Readonly<Record<HuntLootKind, string>> = { fragment: '조각', core: '코어', consumable: '소비', event: '이벤트' }

/** 보유를 세어 파는 분류. 사냥 기록에서 가격을 비운 개수가 보유다 */
export type HeldLootKind = 'fragment' | 'core'

/** 보유를 세어 파는 분류인가 */
export function isHeldLootKind(kind: HuntLootKind): kind is HeldLootKind {
  return kind === 'fragment' || kind === 'core'
}

/** 캐릭터 고르개의 `모든 캐릭터` 값. ocid 와 겹치지 않는다 */
export const ALL_CHARACTERS = 'all'

/** 조각의 보유 · 판매 줄 id. 코어의 줄 id 는 아이템 줄 id 다 */
const FRAGMENT_LINE_ID = 'fragment'

/** 보관한 조각 개수를 읽는 함수. 못 읽으면 `null` 이다. 뺄 기록 id 는 고치는 중인 정산 기록이다 */
export type LoadFragmentStorage = (ocid: string, dateKey: string, excludeRecordId: string | undefined) => Promise<number | null>

/** 보관한 코어 개수를 코어의 아이템 줄 id 별로 읽는 함수. 못 읽으면 `null` 이고, 보관한 적이 없는 코어는 칸이 없다 */
export type LoadHuntCoreStorage = (
  ocid: string,
  dateKey: string,
  excludeRecordId: string | undefined,
) => Promise<Readonly<Record<string, number>> | null>

/** 이 폼이 화면에서 받는 보유 조회 둘 */
export interface HeldLootLoaders {
  readonly loadFragmentStorage: LoadFragmentStorage
  readonly loadHuntCoreStorage: LoadHuntCoreStorage
}

/** 캐릭터(ocid)마다 보유한 조각과 코어. 못 읽은 칸은 `null` 이다 */
export type HeldLoot = Readonly<Record<string, { readonly fragments: number | null; readonly cores: Readonly<Record<string, number>> | null }>>

/**
 * 인벤토리 사냥 칸에서 연 판매의 대표 캐릭터 줄이 함께 세는 캐릭터. 캐릭터 관리에서 뺀 캐릭터라 목록에 서지 않는다. 그 칸의 개수에
 * 뺀 캐릭터의 보유가 들어서, 함께 세지 않으면 칸에서 연 판매가 칸의 개수만큼 팔지 못한다.
 */
export interface HeldStandIn {
  /** 대표 캐릭터. 칸 얼굴의 캐릭터다 */
  readonly ocid: string
  /** 함께 세는 뺀 캐릭터. 이름순이다 */
  readonly untracked: readonly string[]
}

/**
 * 추적 캐릭터와 함께 세는 뺀 캐릭터(`standIn`)마다 보유한 조각과 코어. 분류 칸에 `코어` 가 서는지, 캐릭터 목록의 개수, 판매 칸의 보유가 모두 이 값을 읽는다.
 *
 * 날짜나 캐릭터를 바꾸면 다시 센다. 고르는 날짜마다 팔 수 있는 개수가 다르다.
 *
 * @returns 캐릭터나 보유를 읽는 동안은 `null` 이다. 날짜를 빠르게 바꾸면 먼저 부른 응답이 늦게 올 수 있어 열쇠가 다른 값은 안 쓴다
 * @example const held = useHeldLoot(props)
 */
export function useHeldLoot(
  props: HeldLootLoaders & {
    readonly characters: readonly { readonly ocid: string }[]
    readonly dateKey: string
    readonly editing?: IncomeRecord
    readonly standIn?: HeldStandIn
  },
): HeldLoot | null {
  const { characters, dateKey, loadFragmentStorage, loadHuntCoreStorage } = props
  const editingId = props.editing?.id
  const editingOcid = props.editing?.ocid ?? null
  // 추적을 푼 캐릭터의 기록도 고쳐 열 수 있다.
  const ocids = [
    ...new Set([...characters.map((each) => each.ocid), ...(props.standIn?.untracked ?? []), ...(editingOcid === null ? [] : [editingOcid])]),
  ].join(',')
  const key = `${dateKey}:${editingId ?? ''}:${ocids}`
  const [loaded, setLoaded] = useState<{ key: string; held: HeldLoot } | null>(null)
  useEffect(() => {
    if (ocids === '') return
    let alive = true
    void Promise.all(
      ocids.split(',').map(async (ocid) => {
        const [fragments, cores] = await Promise.all([
          loadFragmentStorage(ocid, dateKey, editingId).catch(() => null),
          loadHuntCoreStorage(ocid, dateKey, editingId).catch(() => null),
        ])
        return [ocid, { fragments, cores }] as const
      }),
    ).then((pairs) => {
      if (alive) setLoaded({ key, held: Object.fromEntries(pairs) })
    })
    return () => {
      alive = false
    }
  }, [key, ocids, dateKey, editingId, loadFragmentStorage, loadHuntCoreStorage])
  return ocids !== '' && loaded?.key === key ? loaded.held : null
}

/** 한 캐릭터가 보유한 개수. 읽는 중이거나 못 읽었으면 `null` 이다 */
function heldCountOf(held: HeldLoot | null, ocid: string, id: string): number | null {
  const mine = held?.[ocid]
  if (mine === undefined) return null
  if (id === FRAGMENT_LINE_ID) return mine.fragments
  return mine.cores === null ? null : (mine.cores[id] ?? 0)
}

/**
 * 캐릭터 줄 하나의 개수. 대표 캐릭터 줄은 자기 보유에 함께 세는 뺀 캐릭터 가운데 보유가 1개 이상인 캐릭터의 보유를 더한다. 인벤토리 칸이
 * 그렇게 세기 때문이다. 한 캐릭터라도 못 읽었으면 `null` 이다.
 */
function rowCountOf(held: HeldLoot | null, standIn: HeldStandIn | undefined, ocid: string, id: string): number | null {
  const own = heldCountOf(held, ocid, id)
  if (standIn === undefined || standIn.ocid !== ocid) return own
  const others = standIn.untracked.map((each) => heldCountOf(held, each, id))
  if (own === null || others.some((count) => count === null)) return null
  return others.reduce<number>((sum, count) => sum + Math.max(count ?? 0, 0), own)
}

/**
 * 대표 캐릭터 줄로 판 개수를 캐릭터마다 나눈 것. 대표 캐릭터의 보유부터 줄이고, 넘는 몫은 보유가 많은 뺀 캐릭터부터다. 같으면
 * 이름순(`untracked` 차례)이다. 보유는 캐릭터마다 세서, 대표 캐릭터 이름으로 모두 적으면 뺀 캐릭터의 보유가 줄지 않는다. 보유를 넘는
 * 몫은 대표 캐릭터에 둔다. 저장이 막히는 개수라도 금액은 친 개수대로 보인다.
 */
function sellersOf(held: HeldLoot | null, standIn: HeldStandIn | undefined, ocid: string, id: string, count: number): { ocid: string; count: number }[] {
  if (standIn === undefined || standIn.ocid !== ocid) return [{ ocid, count }]
  let rest = Math.max(count - Math.max(heldCountOf(held, ocid, id) ?? 0, 0), 0)
  const others: { ocid: string; count: number }[] = []
  const byHeld = standIn.untracked
    .map((each) => ({ ocid: each, held: Math.max(heldCountOf(held, each, id) ?? 0, 0) }))
    .sort((left, right) => right.held - left.held)
  for (const other of byHeld) {
    const take = Math.min(rest, other.held)
    if (take > 0) others.push({ ocid: other.ocid, count: take })
    rest -= take
  }
  const mine = count - others.reduce((sum, each) => sum + each.count, 0)
  return mine > 0 || others.length === 0 ? [{ ocid, count: mine }, ...others] : others
}

/** 한 캐릭터라도 1개 이상 보유한 코어의 아이템 줄 id. 낮은 지역의 코어부터다 */
function heldCoreIdsOf(held: HeldLoot | null): string[] {
  if (held === null) return []
  return huntCores()
    .map((core) => core.itemId)
    .filter((id) => Object.keys(held).some((ocid) => (heldCountOf(held, ocid, id) ?? 0) > 0))
}

/**
 * 이 폼에 서는 아이템과 분류 칸. 고치기는 그 줄의 아이템 하나, 새로 적을 때는 그 날 팔 수 있는 것 전부다.
 *
 * 보유한 코어가 없으면 `코어` 칸을, 열린 이벤트가 없으면 `이벤트` 칸을 뺀다. 고를 수 없는 칸을 흐리게 세워 두면 쓸모없는 칸이 하나 느는
 * 것이라서다.
 *
 * @param category 어느 분류로 열었나. 솔 에르다 조각이면 조각 칸 하나뿐이다
 * @param held 읽는 동안(`null`)에는 이미 고른 `코어` 칸만 남는다. 날짜를 바꿀 때마다 칸이 사라졌다 서면 친 값이 함께 사라진다
 * @param first 처음에 골라진 칸. 인벤토리의 코어 칸에서 열면 `core` 다. 그때는 보유한 코어가 없어도 `코어` 칸이 남는다. 사냥 전 날짜로
 *   옮겼을 때 조각을 파는 칸으로 바뀌지 않게 한다
 * @example const loot = useHuntLootKinds(props.editing, props.category, props.dateKey, held)
 */
export function useHuntLootKinds(
  editing: IncomeRecord | undefined,
  category: 'sol_erda_fragment' | 'hunt_loot_sale',
  dateKey: string,
  held: HeldLoot | null,
  first: HuntLootKind | null = null,
) {
  const [chosen, setChosen] = useState<HuntLootKind | null>(first)
  const editingLoot = editing?.category === 'hunt_loot_sale' ? findHuntLoot(editing.itemKey) : null
  const items: readonly HuntLoot[] = editingLoot !== null ? [editingLoot] : huntLootOn(dateKey)
  const hasCore = editingLoot !== null || first === 'core' || (held === null ? chosen === 'core' : heldCoreIdsOf(held).length > 0)
  const kinds: readonly HuntLootKind[] =
    category === 'sol_erda_fragment'
      ? ['fragment']
      : HUNT_LOOT_KINDS.filter((kind) => items.some((item) => item.type === kind) && (kind !== 'core' || hasCore))
  /** 날짜를 바꿔 이벤트가 닫히면 고른 칸이 사라진다. 그때는 첫 칸이다 */
  const kind = chosen !== null && kinds.includes(chosen) ? chosen : (kinds[0] ?? 'fragment')
  return { items, kinds, kind, setKind: setChosen }
}

/** 캐릭터 목록의 줄 오른쪽에 서는 아이템 하나의 보유 */
export interface HeldNote {
  readonly id: string
  readonly name: string
  readonly iconAssetId: string | null
  /** `42개` */
  readonly text: string
  /** 그 아이템의 가장 긴 글자. 개수 칸을 이 폭으로 두면 줄마다 그림이 세로로 한 줄에 선다 */
  readonly widest: string
}

/**
 * 조각 · 코어 칸 캐릭터 목록의 보유 개수. 고른 칸의 아이템만 낸다.
 *
 * 못 읽은 캐릭터는 적지 않는다. 0 으로 적으면 보유가 있는데도 없다고 보인다. `모든 캐릭터` 줄은 함께 세는 뺀 캐릭터까지 보유가 1개 이상인
 * 캐릭터의 합이다. 판매 칸이 그 합을 판 개수로 세운다. 한 캐릭터라도 못 읽으면 안 적는다. 뺀 캐릭터는 줄이 없고 대표 캐릭터 줄이 함께 센다.
 *
 * @returns 캐릭터(ocid 나 `모든 캐릭터`)의 줄에 세울 것. 적을 것이 없으면 `null` 이다
 * @example const notesOf = heldNotesOf(kind, held, props.standIn)
 */
export function heldNotesOf(kind: HuntLootKind, held: HeldLoot | null, standIn?: HeldStandIn): (value: string) => readonly HeldNote[] | null {
  if (held === null || !isHeldLootKind(kind)) return () => null
  const textOf = (count: number) => `${count.toLocaleString('ko-KR')}개`
  const rows = Object.keys(held).filter((ocid) => standIn?.untracked.includes(ocid) !== true)
  const columns = heldItemsOf(kind, held).map((item) => {
    const raw = Object.keys(held).map((ocid) => heldCountOf(held, ocid, item.id))
    const all = raw.every((count) => count !== null) ? raw.reduce<number>((sum, count) => sum + Math.max(count ?? 0, 0), 0) : null
    const counts = rows.map((ocid) => [ocid, rowCountOf(held, standIn, ocid, item.id)] as const)
    const texts = new Map([...counts, [ALL_CHARACTERS, all] as const].flatMap(([value, count]) => (count === null ? [] : [[value, textOf(count)]])))
    const widest = [...texts.values()].reduce((longest, text) => (text.length > longest.length ? text : longest), '')
    return { item, texts, widest }
  })
  return (value) => {
    const notes = columns.flatMap(({ item, texts, widest }): HeldNote[] => {
      const text = texts.get(value)
      return text === undefined ? [] : [{ id: item.id, name: item.name, iconAssetId: item.iconAssetId, text, widest }]
    })
    return notes.length === 0 ? null : notes
  }
}

/** 판매 칸의 아이템 하나 */
export interface SettleItem {
  /** 조각은 `fragment`, 코어는 아이템 줄 id */
  readonly id: string
  readonly name: string
  readonly iconAssetId: string | null
  /** 기록이 가리키는 아이템 key. 조각은 `솔 에르다 조각` 분류로 저장해 `null` 이다 */
  readonly itemKey: string | null
}

function fragmentItem(): SettleItem {
  // 표에 조각 줄이 없으면 분류 줄의 이름 · 그림을 쓴다. 옛 조각 정산 카드가 그 분류다.
  const named = findHuntLoot('sol_erda_fragment') ?? cashbookCategoryOf('income', 'sol_erda_fragment')
  return { id: FRAGMENT_LINE_ID, name: named?.name ?? '', iconAssetId: named?.iconAssetId ?? null, itemKey: null }
}

function coreItems(): SettleItem[] {
  return huntCores().map((core) => ({ id: core.itemId, name: core.name, iconAssetId: core.iconAssetId, itemKey: core.key }))
}

/** 한 캐릭터라도 보유한 아이템. 조각은 보유가 없어도 선다 */
function heldItemsOf(kind: HeldLootKind, held: HeldLoot): SettleItem[] {
  if (kind === 'fragment') return [fragmentItem()]
  const ids = heldCoreIdsOf(held)
  return coreItems().filter((item) => ids.includes(item.id))
}

/**
 * 조각 · 코어 칸에 블록으로 서는 아이템.
 *
 * 코어는 고른 캐릭터가 1개 이상 보유한 것이 낮은 지역부터 선다. 캐릭터를 고르기 전이거나 고른 캐릭터가 하나도 없으면 다른 캐릭터가 보유한
 * 코어가, 아무도 없으면 모든 코어가 선다. 칸이 비면 무엇을 파는 곳인지 보이지 않는다. 고치기는 그 기록의 아이템 하나다.
 *
 * 대표 캐릭터를 고르면 함께 세는 뺀 캐릭터가 보유한 코어도 그 캐릭터의 것으로 선다.
 *
 * @example const items = settleItemsOf(kind, { ocid, held, editing: props.editing, standIn: props.standIn })
 */
export function settleItemsOf(
  kind: HeldLootKind,
  now: { readonly ocid: string | null; readonly held: HeldLoot | null; readonly editing?: IncomeRecord; readonly standIn?: HeldStandIn },
): readonly SettleItem[] {
  const { ocid, held, editing, standIn } = now
  if (kind === 'fragment') return [fragmentItem()]
  if (editing !== undefined) return coreItems().filter((item) => item.itemKey === editing.itemKey)
  const anyone = held === null ? [] : heldItemsOf('core', held)
  if (anyone.length === 0) return coreItems()
  const mine = ocid === null ? [] : anyone.filter((item) => (rowCountOf(held, standIn, ocid, item.id) ?? 0) > 0)
  return mine.length === 0 ? anyone : mine
}

/** 아이템 하나에 친 값. 소비는 단가를 표가 정해 개수만 든다 */
interface Typed {
  readonly price: string
  readonly count: string
}

/** 판 기록의 개당 가격을 되짚은 글자. 받은 돈은 수수료를 뗀 값이라 뗀 몫을 더해 나눈다 */
function unitPriceTextOf(record: IncomeRecord, quantity: number): string {
  return quantity <= 0 ? '' : mesoTextOf(Math.round(((record.mesoAmount ?? 0) + (record.saleFeeMeso ?? 0)) / quantity))
}

/**
 * 소비 · 이벤트 칸의 값과 저장할 기록. 아이템마다 친 값을 들고, 개수를 친 아이템만 한 줄씩 저장한다.
 *
 * 이벤트(`auction`)는 경매장에 팔아 단가를 치고 수수료를 아이템마다 뗀다. 소비는 NPC 가격이 정해져 개수만 친다.
 *
 * @example const form = useLootForm(props.editing, { ocid, dateKey, items, auction: kind === 'event' })
 */
export function useLootForm(
  editing: IncomeRecord | undefined,
  options: { readonly ocid: string | null; readonly dateKey: string; readonly items: readonly HuntLoot[]; readonly auction: boolean },
) {
  const { ocid, dateKey, items, auction } = options
  const [typed, setTyped] = useState<Readonly<Record<string, Typed>>>(() => {
    if (editing === undefined || editing.itemKey === null) return {}
    const quantity = editing.quantity ?? 0
    return { [editing.itemKey]: { price: unitPriceTextOf(editing, quantity), count: mesoTextOf(quantity) } }
  })
  const fee = useSaleFeeChoice(editing, ocid, dateKey)
  const feePercent = auction ? fee.percent : null
  const lines = items.map((item) => {
    const count = mesoValueOf(typed[item.key]?.count ?? '')
    const price = auction ? mesoValueOf(typed[item.key]?.price ?? '') : (item.npcPriceMeso ?? 0)
    const gross = count * price
    const net = feePercent === null ? gross : netProceedsMeso(gross, feePercent)
    return { item, count, price, gross, net }
  })
  const counted = lines.filter((line) => line.count > 0)
  /** 개수를 친 아이템이 하나는 있어야 하고, 그 아이템은 모두 단가가 있어야 한다 */
  const canSave = ocid !== null && counted.length > 0 && counted.every((line) => line.price > 0) && (!auction || fee.ready)
  const drafts: IncomeDraft[] = counted.map((line) => ({
    ocid,
    earnedOn: dateKey,
    category: 'hunt_loot_sale',
    // 이름은 전리품 표가 key 로 든다.
    item: null,
    itemKey: line.item.key,
    mesoAmount: line.net,
    saleFeePercent: feePercent,
    saleFeeMeso: feePercent === null ? null : line.gross - line.net,
    saleFeeAuto: auction && fee.auto,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: line.count,
    itemKind: null,
    hunt: null,
  }))

  return {
    /** 아이템 key 의 친 개당 가격 · 개수. 안 친 칸은 빈 글자다 */
    typedOf: (key: string): Typed => typed[key] ?? { price: '', count: '' },
    type: (key: string, field: keyof Typed, value: string) =>
      setTyped((current) => ({ ...current, [key]: { ...(current[key] ?? { price: '', count: '' }), [field]: value } })),
    fee,
    total: counted.reduce((sum, line) => sum + line.net, 0),
    canSave,
    drafts,
  }
}

/**
 * 조각 · 코어 칸의 값과 저장할 기록. 사냥에서 가격을 비워 보관한 것을 판 날에 적는다.
 *
 * 보유는 캐릭터별이고, 고른 날과 그 뒤 모든 날의 남은 개수 가운데 가장 작은 값이다. 그래서 캐릭터가 필수다. `모든 캐릭터` 를 고르면 개수를
 * 못 치고, 아이템마다 보유가 있는 캐릭터의 보유를 한 줄씩 저장한다. 한 줄로 묶으면 캐릭터별로 세는 보유가 어느 캐릭터에서도 줄지 않는다.
 * 함께 세는 뺀 캐릭터(`standIn`)도 그렇게 저장하고, 대표 캐릭터 줄로 판 개수는 `sellersOf` 대로 나눠 저장한다.
 *
 * 금액은 `개수 × 개당 가격` 에서 판매 수수료를 뗀 값이다. 개수는 `quantity` 칸에 담아 고쳐 열 때 단가를 `(받은 돈 + 뗀 몫) ÷ 개수` 로
 * 되짚는다.
 *
 * @param options.items `settleItemsOf` 가 낸 아이템. 여기에 없는 아이템은 친 값이 있어도 저장하지 않는다
 * @example const form = useSettleForm(props.editing, { ocid, dateKey, characters, held, items })
 */
export function useSettleForm(
  editing: IncomeRecord | undefined,
  options: {
    readonly ocid: string | null
    readonly dateKey: string
    readonly characters: readonly { readonly ocid: string }[]
    readonly held: HeldLoot | null
    readonly items: readonly SettleItem[]
    readonly standIn?: HeldStandIn
  },
) {
  const { ocid, dateKey, characters, held, items, standIn } = options
  const all = ocid === ALL_CHARACTERS
  const [typed, setTyped] = useState<Readonly<Record<string, Typed>>>(() => {
    const quantity = editing?.quantity ?? 0
    if (editing === undefined || quantity <= 0) return {}
    const [item] = items
    return item === undefined ? {} : { [item.id]: { price: unitPriceTextOf(editing, quantity), count: mesoTextOf(quantity) } }
  })
  /** 아이템마다 팔 캐릭터와 보유. 모든 캐릭터면 함께 세는 뺀 캐릭터까지 보유가 1개 이상인 캐릭터다 */
  const sold = items.map((item) => {
    if (!all) return { item, sellers: [], storage: ocid === null ? null : rowCountOf(held, standIn, ocid, item.id) }
    const counts = [...characters.map((each) => each.ocid), ...(standIn?.untracked ?? [])].map((each) => ({
      ocid: each,
      count: heldCountOf(held, each, item.id),
    }))
    // 한 캐릭터라도 못 읽었으면 모른다. 빼고 저장하면 그 몫이 남는데도 모두 판 것처럼 보인다.
    const known = counts.length > 0 && counts.every((each) => each.count !== null)
    const sellers = known ? counts.flatMap((each) => ((each.count ?? 0) > 0 ? [{ ocid: each.ocid, count: each.count ?? 0 }] : [])) : []
    return { item, sellers, storage: known ? sellers.reduce((sum, each) => sum + each.count, 0) : null }
  })
  const everyone = [...new Set(sold.flatMap((each) => each.sellers.map((seller) => seller.ocid)))]
  const fee = useSaleFeeChoice(editing, all ? null : ocid, dateKey, all ? everyone : undefined)

  const lines = sold.map(({ item, sellers, storage }) => {
    const { price: priceText, count: countText } = typed[item.id] ?? { price: '', count: '' }
    const count = all ? (storage ?? 0) : mesoValueOf(countText)
    const price = mesoValueOf(priceText)
    // 모든 캐릭터면 캐릭터마다 그 캐릭터의 요율로 뗀다. 대표 캐릭터 줄로 나눈 몫은 같은 메이플 ID 라 등급이 같다.
    const parts = all
      ? sellers.map((each) => ({ ...each, percent: fee.percentOf(each.ocid) }))
      : ocid === null
        ? [{ ocid, count, percent: fee.percent }]
        : sellersOf(held, standIn, ocid, item.id, count).map((each) => ({ ...each, percent: fee.percent }))
    return {
      ...item,
      storage,
      count,
      countText,
      priceText,
      /** 개수 칩. `모두` 는 보유로 바꾸고, 보유를 모르거나 0 이하면 넣을 값이 없어 안 선다 */
      countChips: storage !== null && storage > 0 ? [{ label: '모두', value: storage, set: true }, ...COUNT_QUICK_ADDS] : COUNT_QUICK_ADDS,
      parts: parts.map((part) => {
        const gross = part.count * price
        return { ...part, gross, amount: part.percent === null ? gross : netProceedsMeso(gross, part.percent) }
      }),
    }
  })
  const counted = lines.filter((line) => line.count > 0)
  const drafts: IncomeDraft[] = counted.flatMap((line) =>
    line.parts.map((part) => ({
      ocid: part.ocid,
      earnedOn: dateKey,
      category: line.itemKey === null ? 'sol_erda_fragment' : 'hunt_loot_sale',
      item: null,
      itemKey: line.itemKey,
      mesoAmount: part.amount,
      saleFeePercent: part.percent,
      saleFeeMeso: part.percent === null ? null : part.gross - part.amount,
      saleFeeAuto: fee.auto,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      // 판 개수. 보유 조회가 이 칸을 빼고, 고쳐 열 때 단가를 되짚는다.
      quantity: part.count,
      hunt: null,
      itemKind: null,
    })),
  )

  return {
    all,
    /** 아이템 블록. 개수와 가격을 친 글자로 든다 */
    lines,
    type: (id: string, field: keyof Typed, value: string) =>
      setTyped((current) => ({ ...current, [id]: { ...(current[id] ?? { price: '', count: '' }), [field]: value } })),
    fee,
    amount: counted.reduce((sum, line) => sum + line.parts.reduce((each, part) => each + part.amount, 0), 0),
    /** 개수를 친 아이템이 하나는 있어야 하고, 그 개수는 보유까지다. 개당 가격은 0 이어도 된다. 직접 쓴 것을 보유에서 덜어 낸다 */
    canSave: counted.length > 0 && counted.every((line) => line.storage !== null && line.count <= line.storage) && fee.ready,
    drafts,
  }
}
