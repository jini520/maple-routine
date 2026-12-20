/**
 * 사냥 전리품 판매 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다. 맨 위 `분류` 로 조각 · 소비 · 이벤트 칸을
 * 가른다.
 *
 * | 분류 | 아이템 | 치는 것 | 수수료 |
 * |---|---|---|---|
 * | 조각 | 솔 에르다 조각 | 개당 가격 · 개수(보유까지) | 뗀다 |
 * | 소비 | NPC 가격이 정해진 아이템 | 개수 | 없다 |
 * | 이벤트 | 기간 안의 이벤트 아이템 | 아이템마다 개당 가격 · 개수 | 뗀다 |
 *
 * 아이템은 서버 전리품 표가 정한다. 한 번에 여러 아이템을 치고 저장은 아이템마다 한 줄이다. 한 줄로 묶으면 통계와 하루 상세에서 아이템별 수익을
 * 못 나눈다. 조각 칸은 옛 조각 정산 그대로 `sol_erda_fragment` 한 줄이다.
 */
import { useEffect, useMemo, useState } from 'react'

import { COUNT_QUICK_ADDS } from '../../constants/domain/quick-adds'
import { findHuntLoot, huntLootOn, type HuntLoot, type HuntLootKind } from '../../lib/cashbook/hunt-loot'
import { netProceedsMeso, type FeePercent } from '../../lib/cashbook/item-split'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import { HUNT_LOOT_TYPES } from '../../types/game-data'
import type { IncomeDraft } from './records'
import { useSaleFeeChoice } from './sale-fee-choice'

/** 분류 칸의 이름 */
export const HUNT_LOOT_KIND_NAMES: Readonly<Record<HuntLootKind, string>> = { fragment: '조각', core: '코어', consumable: '소비', event: '이벤트' }

/** 캐릭터 고르개의 `모든 캐릭터` 값. ocid 와 겹치지 않는다 */
export const ALL_CHARACTERS = 'all'

/** 보관 개수를 읽는 함수. 못 읽으면 `null` 이다. 뺄 기록 id 는 고치는 중인 정산 기록이다 */
export type LoadFragmentStorage = (ocid: string, dateKey: string, excludeRecordId: string | undefined) => Promise<number | null>

/**
 * 이 폼에 서는 아이템과 분류 칸. 고치기는 그 줄의 아이템 하나, 새로 적을 때는 그 날 팔 수 있는 것 전부다.
 *
 * 열린 이벤트가 없으면 `이벤트` 칸을 뺀다. 고를 수 없는 칸을 흐리게 세워 두면 쓸모없는 칸이 하나 느는 것이라서다.
 *
 * @param category 어느 분류로 열었나. 솔 에르다 조각이면 조각 칸 하나뿐이다
 * @example const loot = useHuntLootKinds(props.editing, props.category, props.dateKey)
 */
export function useHuntLootKinds(editing: IncomeRecord | undefined, category: 'sol_erda_fragment' | 'hunt_loot_sale', dateKey: string) {
  const [chosen, setChosen] = useState<HuntLootKind | null>(null)
  const editingLoot = editing?.category === 'hunt_loot_sale' ? findHuntLoot(editing.itemKey) : null
  const items: readonly HuntLoot[] = editingLoot !== null ? [editingLoot] : huntLootOn(dateKey)
  const kinds: readonly HuntLootKind[] =
    category === 'sol_erda_fragment' ? ['fragment'] : HUNT_LOOT_TYPES.filter((kind) => items.some((item) => item.type === kind))
  /** 날짜를 바꿔 이벤트가 닫히면 고른 칸이 사라진다. 그때는 첫 칸이다 */
  const kind = chosen !== null && kinds.includes(chosen) ? chosen : (kinds[0] ?? 'fragment')
  return { items, kinds, kind, setKind: setChosen }
}

/**
 * 조각 칸 캐릭터 목록의 `보유 n개`(ocid 별). 정산 폼의 보유 줄과 같은 조회를 캐릭터마다 한다.
 *
 * 못 읽은 캐릭터는 적지 않는다. 0 으로 적으면 보관이 있는데도 없다고 보인다. `모든 캐릭터` 줄은 보관이 1개 이상인 캐릭터의 합이다. 정산 폼이
 * 그 합을 판 개수로 세운다. 한 캐릭터라도 못 읽으면 안 적는다.
 *
 * @param active 조각 칸일 때만 센다
 */
export function useHeldNotes(
  active: boolean,
  props: {
    readonly characters: readonly { readonly ocid: string }[]
    readonly dateKey: string
    readonly editing?: IncomeRecord
    readonly loadFragmentStorage: LoadFragmentStorage
  },
): Readonly<Record<string, string>> {
  const { characters, dateKey, loadFragmentStorage } = props
  const editingId = props.editing?.id
  const key = `${dateKey}:${editingId ?? ''}:${characters.map((each) => each.ocid).join(',')}`
  const [loaded, setLoaded] = useState<{ key: string; notes: Record<string, string> } | null>(null)
  useEffect(() => {
    if (!active) return
    let alive = true
    void Promise.all(
      characters.map(async (each) => [each.ocid, await loadFragmentStorage(each.ocid, dateKey, editingId).catch(() => null)] as const),
    ).then((pairs) => {
      if (!alive) return
      const notes: Record<string, string> = {}
      let total: number | null = 0
      for (const [ocid, count] of pairs) {
        if (count !== null) notes[ocid] = `보유 ${count.toLocaleString('ko-KR')}개`
        total = count === null || total === null ? null : total + Math.max(count, 0)
      }
      if (total !== null) notes[ALL_CHARACTERS] = `보유 ${total.toLocaleString('ko-KR')}개`
      setLoaded({ key, notes })
    })
    return () => {
      alive = false
    }
  }, [active, key, characters, dateKey, editingId, loadFragmentStorage])
  return active && loaded?.key === key ? loaded.notes : {}
}

/** 아이템 하나에 친 값. 소비는 단가를 표가 정해 개수만 든다 */
interface Typed {
  readonly price: string
  readonly count: string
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
    // 받은 돈은 수수료를 뗀 값이라 뗀 몫을 더해 단가를 되짚는다.
    const price = quantity <= 0 ? '' : mesoTextOf(Math.round(((editing.mesoAmount ?? 0) + (editing.saleFeeMeso ?? 0)) / quantity))
    return { [editing.itemKey]: { price, count: mesoTextOf(quantity) } }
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
 * 솔 에르다 조각 정산 칸의 값과 저장할 기록. 사냥에서 가격을 나중에 입력으로 보관한 조각을 판 날에 적는다.
 *
 * 보관은 캐릭터별이고, 고른 날과 그 뒤 모든 날의 남은 개수 가운데 가장 작은 값이다. 그래서 캐릭터가 필수이고 날짜나 캐릭터를 바꾸면 다시 센다.
 * `모든 캐릭터` 를 고르면 개수를 못 치고, 보관이 있는 캐릭터마다 그 보관을 한 줄씩 저장한다. 한 줄로 묶으면 캐릭터별로 세는 보관이 어느
 * 캐릭터에서도 줄지 않는다.
 *
 * 금액은 `개수 × 개당 가격` 에서 판매 수수료를 뗀 값이다. 개수는 `quantity` 칸에 담아 고쳐 열 때 단가를 `(받은 돈 + 뗀 몫) ÷ 개수` 로
 * 되짚는다.
 *
 * @example const form = useFragmentSettleForm(props.editing, { ocid, dateKey, characters, loadFragmentStorage })
 */
export function useFragmentSettleForm(
  editing: IncomeRecord | undefined,
  options: {
    readonly ocid: string | null
    readonly dateKey: string
    readonly characters: readonly { readonly ocid: string }[]
    readonly loadFragmentStorage: LoadFragmentStorage
  },
) {
  const { ocid, dateKey, characters, loadFragmentStorage } = options
  const all = ocid === ALL_CHARACTERS
  const [countText, setCountText] = useState(mesoTextOf(editing?.quantity ?? 0))
  /** 친 단가를 되짚는다. 받은 돈은 수수료를 뗀 값이라 뗀 몫을 더해 나눈다. `quantity` 가 없으면 빈 칸이다 */
  const [priceText, setPriceText] = useState(() => {
    const quantity = editing?.quantity ?? null
    if (quantity === null || quantity <= 0) return ''
    return mesoTextOf(Math.round(((editing?.mesoAmount ?? 0) + (editing?.saleFeeMeso ?? 0)) / quantity))
  })
  /** 읽어 온 보관과 어느 캐릭터들 · 날짜로 읽었는지. 캐릭터를 빠르게 바꾸면 먼저 부른 응답이 늦게 올 수 있어 열쇠가 다른 값은 안 쓴다 */
  const [loaded, setLoaded] = useState<{ key: string; counts: readonly (number | null)[] } | null>(null)
  const editingId = editing?.id
  /** 보관을 셀 캐릭터. 모든 캐릭터면 받은 캐릭터 전부다 */
  const targets = useMemo(
    () => (ocid === null ? [] : ocid === ALL_CHARACTERS ? characters.map((each) => each.ocid) : [ocid]),
    [ocid, characters],
  )
  const storageKey = `${targets.join(',')}:${dateKey}`

  useEffect(() => {
    if (targets.length === 0) return
    const key = `${targets.join(',')}:${dateKey}`
    let live = true
    void Promise.all(targets.map((each) => loadFragmentStorage(each, dateKey, editingId))).then((counts) => {
      if (live) setLoaded({ key, counts })
    })
    return () => {
      live = false
    }
  }, [targets, dateKey, editingId, loadFragmentStorage])

  /** 캐릭터마다 센 보관. 안 골랐거나 읽는 중이거나 한 캐릭터라도 못 읽었으면 `null` 이다 */
  const counts = loaded !== null && loaded.key === storageKey && !loaded.counts.includes(null) ? loaded.counts : null
  /** 모든 캐릭터에서 정산할 캐릭터와 개수. 보관이 0 이하인 캐릭터는 팔 것이 없다 */
  const sellers =
    all && counts !== null
      ? targets.map((each, index) => ({ ocid: each, count: counts[index] ?? 0 })).filter((each) => each.count > 0)
      : []
  /** 보유 줄의 수. 모든 캐릭터면 정산할 보관의 합이다 */
  const storage = counts === null ? null : all ? sellers.reduce((sum, each) => sum + each.count, 0) : (counts[0] ?? null)
  const fee = useSaleFeeChoice(editing, all ? null : ocid, dateKey, all ? sellers.map((each) => each.ocid) : undefined)
  const count = all ? (storage ?? 0) : mesoValueOf(countText)
  const price = mesoValueOf(priceText)
  /** 저장할 줄. 모든 캐릭터면 캐릭터마다 그 캐릭터의 요율로 뗀다 */
  const lineOf = (lineOcid: string | null, lineCount: number, percent: FeePercent | null) => {
    const gross = lineCount * price
    return { ocid: lineOcid, count: lineCount, percent, gross, amount: percent === null ? gross : netProceedsMeso(gross, percent) }
  }
  const lines = all ? sellers.map((each) => lineOf(each.ocid, each.count, fee.percentOf(each.ocid))) : [lineOf(ocid, count, fee.percent)]
  const drafts: IncomeDraft[] = lines.map((line) => ({
    ocid: line.ocid,
    earnedOn: dateKey,
    category: 'sol_erda_fragment',
    item: null,
    itemKey: null,
    mesoAmount: line.amount,
    saleFeePercent: line.percent,
    saleFeeMeso: line.percent === null ? null : line.gross - line.amount,
    saleFeeAuto: fee.auto,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    // 판 개수. 보관 조회가 이 칸을 빼고, 고쳐 열 때 단가를 되짚는다.
    quantity: line.count,
    hunt: null,
    itemKind: null,
  }))

  return {
    all,
    countText,
    setCountText,
    priceText,
    setPriceText,
    storage,
    count,
    /** 개수 칩. `모두` 는 보관 개수로 바꾸고, 보관을 모르거나 0 이하면 넣을 값이 없어 안 선다 */
    countChips: storage !== null && storage > 0 ? [{ label: '모두', value: storage, set: true }, ...COUNT_QUICK_ADDS] : COUNT_QUICK_ADDS,
    fee,
    amount: lines.reduce((sum, line) => sum + line.amount, 0),
    /** 보관이 있어야 하고 개수는 1 부터 보관까지다. 개당 가격은 0 이어도 된다. 직접 쓴 조각을 보관에서 덜어 낸다 */
    canSave: storage !== null && count >= 1 && count <= storage && fee.ready,
    drafts,
  }
}
