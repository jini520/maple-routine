/**
 * 사냥 폼 둘(계산기 · 직접 입력)이 함께 쓰는 솔 에르다 조각 · 어센틱코어 칸의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한
 * 자리에 둔다.
 *
 * 칸마다 개수와 개당 가격을 받는다. 가격 칸은 빈 칸과 0 이 뜻이 다르다. 빈 칸은 안 판 것이라 그 캐릭터의 보관에 들고, 0 은 0 메소에 판
 * 것이다. 가격을 적었을 때만 판매 수수료를 뗀다.
 */
import { useEffect, useState } from 'react'

import { getAssetImage, solErdaFragmentIcon } from '../../lib/assets/asset-lookup'
import { findHuntCore, sortHuntCores } from '../../lib/cashbook/hunting-grounds'
import { hasHuntSale, huntSaleFeeOf, type HuntCoreAmount, type HuntFragmentsInput } from '../../lib/cashbook/hunting-meso'
import { acceptMesoText, mesoTextOf, mesoValueOf, optionalMesoTextOf, optionalMesoValueOf, settleMesoText } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import type { HuntCore } from '../../types/hunting-grounds'
import type { ImageAssetRef } from '../../types/image-asset'
import type { IncomeDraft } from './records'
import { useSaleFeeChoice } from './sale-fee-choice'

/** 고쳐 연 사냥 기록의 조각을 이보다 적게 저장할 수 없는 개수를 읽는 콜백. 화면이 넘긴다 */
export type LoadHuntFragmentFloor = (record: IncomeRecord) => Promise<number>

/** 고쳐 연 사냥 기록의 코어를 이보다 적게 저장할 수 없는 개수를 읽는 콜백. 코어의 아이템 줄 id 별이다 */
export type LoadHuntCoreFloors = (record: IncomeRecord) => Promise<Readonly<Record<string, number>>>

/** 사냥 폼이 화면에서 받는 최소 개수 조회 둘 */
export interface HuntFloorLoaders {
  readonly loadHuntFragmentFloor: LoadHuntFragmentFloor
  readonly loadHuntCoreFloors: LoadHuntCoreFloors
}

/** 조각 · 코어 칸 하나 */
export interface HuntLootCell {
  /** 조각은 `fragment`, 코어는 아이템 줄 id */
  readonly id: string
  readonly name: string
  readonly icon: ImageAssetRef | null
  readonly countText: string
  readonly priceText: string
  /** 친 개수. 앞자리 0 을 걷고 0 이면 빈 칸이다 */
  readonly setCount: (next: string) => void
  /** 친 가격. 앞자리 0 만 걷는다. 0 을 빈 칸으로 접으면 판 것이 보관으로 바뀐다 */
  readonly setPrice: (next: string) => void
  /** 개수를 이보다 적게 저장할 수 없다. 막을 개수가 없으면 `undefined` */
  readonly floor: number | undefined
}

/** 조각 칸의 id */
export const FRAGMENT_CELL_ID = 'fragment'

/** 코어 한 칸에 친 글자 */
interface TypedCore {
  readonly count: string
  readonly price: string
}

const EMPTY_CORE: TypedCore = { count: '', price: '' }

/** 개수 칸의 설명 줄. 최소 개수가 있으면 뒤에 붙인다 */
export function countContextOf(cell: Pick<HuntLootCell, 'name' | 'floor'>): string {
  return cell.floor === undefined ? cell.name : `${cell.name} · 최소 ${cell.floor.toLocaleString()}개`
}

/** 고쳐 연 기록의 최소 개수. 판매 · 헥사 강화가 가져간 몫이다. 읽기 전에는 막을 개수가 없다 */
function useHuntFloors(editing: IncomeRecord | undefined, loaders: HuntFloorLoaders) {
  const { loadHuntFragmentFloor, loadHuntCoreFloors } = loaders
  const [floors, setFloors] = useState<Readonly<Record<string, number>>>({})
  useEffect(() => {
    if (editing === undefined) return
    let alive = true
    void Promise.all([loadHuntFragmentFloor(editing), loadHuntCoreFloors(editing)]).then(([fragment, cores]) => {
      if (alive) setFloors({ ...cores, [FRAGMENT_CELL_ID]: fragment })
    })
    return () => {
      alive = false
    }
  }, [editing, loadHuntFragmentFloor, loadHuntCoreFloors])
  return floors
}

/**
 * 조각 · 코어 칸의 값 · 바꾸는 손잡이 · 판매 수수료.
 *
 * 코어 칸은 폼이 고른 지역이나 레벨의 코어에 고쳐 연 기록의 코어를 더한 것이다. 기록의 코어를 빼면 고쳐 저장할 때 사라진다.
 *
 * @param stored 고쳐 연 기록에 든 조각 · 코어. 새 기록이면 `null`
 * @param now 폼에 지금 든 캐릭터와 날짜, 지금 고른 지역이나 레벨의 코어. 수수료 요율과 최소 개수가 캐릭터와 날짜로 정해진다
 * @example const loot = useHuntFragments(props.editing, detail, { ocid, dateKey, cores: huntCoresForLevel(level) }, options)
 */
export function useHuntFragments(
  editing: IncomeRecord | undefined,
  stored: HuntFragmentsInput | null,
  now: { ocid: string | null; dateKey: string; cores: readonly HuntCore[] },
  loaders: HuntFloorLoaders,
) {
  const [fragmentsText, setFragmentsText] = useState(mesoTextOf(stored?.fragments ?? 0))
  const [fragmentPriceText, setFragmentPriceText] = useState(optionalMesoTextOf(stored?.fragmentPrice ?? null))
  const [typedCores, setTypedCores] = useState<Readonly<Record<string, TypedCore>>>(() =>
    Object.fromEntries(
      (stored?.cores ?? []).map((core) => [core.itemId, { count: mesoTextOf(core.quantity), price: optionalMesoTextOf(core.price) }]),
    ),
  )
  const fragments = mesoValueOf(fragmentsText)
  const fragmentPrice = optionalMesoValueOf(fragmentPriceText)
  const coreIds = sortHuntCores([...new Set([...now.cores.map((core) => core.itemId), ...Object.keys(typedCores)])].map((itemId) => ({ itemId })))
  /** 얻은 코어. 개수를 안 적은 칸은 얻은 것이 없어 가격을 적었어도 빠진다 */
  const cores: HuntCoreAmount[] = coreIds
    .map(({ itemId }) => {
      const typed = typedCores[itemId] ?? EMPTY_CORE
      return { itemId, quantity: mesoValueOf(typed.count), price: optionalMesoValueOf(typed.price) }
    })
    .filter((core) => core.quantity > 0)
  const amounts = { fragments, fragmentPrice, ...(cores.length === 0 ? {} : { cores }) }

  const fee = useSaleFeeChoice(editing, now.ocid, now.dateKey)
  const sold = hasHuntSale(amounts)
  /** 그 자리에서 판 조각 · 코어의 몫에만 붙는 판매 수수료. 판 것이 없으면 0 이다 */
  const saleFee = huntSaleFeeOf(amounts, fee.percent)
  /** 저장할 기록의 수수료 칸. 판 것이 없으면 비운다 */
  const saleFields: Pick<IncomeDraft, 'saleFeePercent' | 'saleFeeMeso' | 'saleFeeAuto'> = {
    saleFeePercent: sold ? fee.percent : null,
    saleFeeMeso: sold && fee.percent !== null ? saleFee : null,
    saleFeeAuto: fee.auto,
  }

  const floors = useHuntFloors(editing, loaders)
  /** 캐릭터나 날짜를 바꾸거나 가격을 적으면 연 기록으로 센 경계가 맞지 않는다. 그때 막히는지는 저장이 본다 */
  const asOpened = editing !== undefined && now.ocid === editing.ocid && now.dateKey === editing.earnedOn
  const floorOf = (id: string, priceText: string): number | undefined => {
    const floor = floors[id] ?? 0
    return asOpened && priceText === '' && floor > 0 ? floor : undefined
  }
  const typeCore = (itemId: string, next: Partial<TypedCore>) =>
    setTypedCores((current) => ({ ...current, [itemId]: { ...(current[itemId] ?? EMPTY_CORE), ...next } }))
  const cells: HuntLootCell[] = [
    {
      id: FRAGMENT_CELL_ID,
      name: '솔 에르다 조각',
      icon: solErdaFragmentIcon(),
      countText: fragmentsText,
      priceText: fragmentPriceText,
      setCount: (next) => setFragmentsText(settleMesoText(acceptMesoText(fragmentsText, next))),
      setPrice: (next) => setFragmentPriceText(settledPrice(fragmentPriceText, next)),
      floor: floorOf(FRAGMENT_CELL_ID, fragmentPriceText),
    },
    ...coreIds.flatMap(({ itemId }): HuntLootCell[] => {
      // 아이템 표에 없는 코어는 보일 이름이 없다. 저장할 값에는 그대로 남는다.
      const core = findHuntCore(itemId)
      if (core === null) return []
      const typed = typedCores[itemId] ?? EMPTY_CORE
      return [
        {
          id: itemId,
          name: core.name,
          icon: getAssetImage(core.iconAssetId),
          countText: typed.count,
          priceText: typed.price,
          setCount: (next) => typeCore(itemId, { count: settleMesoText(acceptMesoText(typed.count, next)) }),
          setPrice: (next) => typeCore(itemId, { price: settledPrice(typed.price, next) }),
          floor: floorOf(itemId, typed.price),
        },
      ]
    }),
  ]

  return {
    /** 조각 다음에 코어가 낮은 지역부터 선다 */
    cells,
    /** 저장할 개수와 가격. 얻은 코어가 없으면 `cores` 칸이 없다 */
    amounts,
    /** 지역이나 캐릭터를 바꿔 칸이 사라지는 코어의 값을 비운다. 화면에 없는 코어가 저장되지 않게 한다 */
    keepCores: (next: readonly HuntCore[]) =>
      setTypedCores((current) => Object.fromEntries(Object.entries(current).filter(([itemId]) => next.some((core) => core.itemId === itemId)))),
    fee,
    saleFee,
    saleFields,
    /** 판 것이 있으면 수수료 요율을 알아야 저장된다 */
    ready: !sold || fee.ready,
  }
}

/** 친 가격을 정리한 글자. 빈 칸과 0 을 가른다 */
function settledPrice(prev: string, next: string): string {
  return optionalMesoTextOf(optionalMesoValueOf(acceptMesoText(prev, next)))
}
