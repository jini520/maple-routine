/** 데모 화면의 사냥 조각. 강은호가 얻은 조각의 일부를 팔고 나머지를 보관한다 */
import { findHuntLoot } from '../../../lib/cashbook/hunt-loot'
import { huntingGroundsFor, huntingRegionsForLevel } from '../../../lib/cashbook/hunting-grounds'
import { huntingMesoOf } from '../../../lib/cashbook/hunting-meso'
import { netProceedsMeso } from '../../../lib/cashbook/item-split'
import type { HuntingRegion } from '../../../types/hunting-grounds'
import { getCurrentKstDateKey } from '../../../lib/scheduler/reset-clock'
import type { IncomeRecord } from '../../../storage/income'
import { SOL_ERDA_FRAGMENT_ITEM_KEY } from '../../../storage/inventory'
import { buildInventoryCells } from '../../inventory/cells'
import type { InventoryView } from '../../inventory/load'
import { demoAutoFee } from './bosses'
import { KANG_EUNHO } from './characters'
import type { CashbookScene, HuntFill } from './scenes'

/** 데모가 다루는 전리품 */
export const DEMO_FRAGMENT_ITEM_KEY = SOL_ERDA_FRAGMENT_ITEM_KEY
/** 사냥에서 얻은 조각 */
export const DEMO_FRAGMENTS = 309
/** 판 조각 */
export const DEMO_SOLD_FRAGMENTS = 200
/** 판 조각의 개당 가격(메소) */
export const DEMO_FRAGMENT_PRICE = 570_000
const SOJAE = 4
const MESO_RATE = 149

/** 그 레벨에 맞는 지역. 코어가 나오는 지역은 조각 칸이 반으로 줄어 먼저 고르지 않는다 */
function regionOf(dateKey: string): HuntingRegion | null {
  const regions = huntingRegionsForLevel(KANG_EUNHO.level, dateKey).filter((region) => region.grounds.length > 0)
  return regions.find((region) => region.core === null) ?? regions[0] ?? null
}

/** 사냥 폼과 판매 폼을 그릴 표를 받았나 */
export function hasDemoLoot(now: Date): boolean {
  return regionOf(getCurrentKstDateKey(now)) !== null && findHuntLoot(SOL_ERDA_FRAGMENT_ITEM_KEY) !== null
}

const RECORD = {
  ocid: KANG_EUNHO.ocid,
  worldKey: KANG_EUNHO.worldKey,
  item: null,
  itemKind: null,
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  quantity: null,
  saleFeePercent: null,
  saleFeeMeso: null,
  saleFeeAuto: true,
} as const

const HUNT_FILLS: readonly HuntFill[] = ['empty', 'character', 'ground', 'sojae', 'fragments']

/**
 * 조각 가격을 비운 사냥 기록. 저장하기 전의 폼도 이 값으로 채운다.
 *
 * @param fill 어디까지 채웠나. 폼은 비운 칸을 고르기 전의 모양으로 그린다
 */
export function demoHuntRecord(now: Date, fill: HuntFill = 'fragments'): IncomeRecord {
  const has = (each: HuntFill): boolean => HUNT_FILLS.indexOf(each) <= HUNT_FILLS.indexOf(fill)
  const earnedOn = getCurrentKstDateKey(now)
  const region = regionOf(earnedOn)!
  const ground = huntingGroundsFor(region, KANG_EUNHO.level)[0]!
  const base = { characterLevel: KANG_EUNHO.level, missedMobs: 0, sojae: has('sojae') ? SOJAE : 1 } as const
  return {
    ...RECORD,
    id: '5d2f8e14-90b7-4c3a-a6d5-38c1f0e7b942',
    ocid: has('character') ? KANG_EUNHO.ocid : null,
    earnedOn,
    category: 'hunting',
    item: has('ground') ? ground.name : null,
    itemKey: has('ground') ? ground.key : null,
    mesoAmount: huntingMesoOf({ ...base, ground, boostPercent: MESO_RATE, boostMultiplier: 1, earnedOn }),
    hunt: { ...base, mode: 'calculator', boosts: [], unionTier: 3, mesoRate: has('character') ? MESO_RATE : 0, fragments: has('fragments') ? DEMO_FRAGMENTS : 0, fragmentPrice: null },
    recordedAt: now.toISOString(),
  }
}

/**
 * 조각을 판 기록. 저장하기 전의 판매 폼도 이 값으로 채운다.
 *
 * @param priced 가격을 적었나. 적기 전의 폼은 개수만 있다
 */
export function demoSaleRecord(now: Date, priced: boolean): IncomeRecord {
  const gross = priced ? DEMO_SOLD_FRAGMENTS * DEMO_FRAGMENT_PRICE : 0
  const { percent } = demoAutoFee()
  const net = netProceedsMeso(gross, percent)
  return {
    ...RECORD,
    id: 'c97a3b60-1e4d-4f28-b5c8-7206d9ae4f13',
    earnedOn: getCurrentKstDateKey(now),
    category: SOL_ERDA_FRAGMENT_ITEM_KEY,
    itemKey: null,
    mesoAmount: net,
    quantity: DEMO_SOLD_FRAGMENTS,
    saleFeePercent: percent,
    saleFeeMeso: gross - net,
    hunt: null,
    recordedAt: new Date(now.getTime() + 60_000).toISOString(),
  }
}

/** 그 장면의 가계부에 적힌 기록 */
export function demoIncomeRecords(scene: Pick<CashbookScene, 'hunted' | 'sold'>, now: Date): IncomeRecord[] {
  return [...(scene.hunted ? [demoHuntRecord(now)] : []), ...(scene.sold ? [demoSaleRecord(now, true)] : [])]
}

/** 팔고 남은 조각만 든 인벤토리 */
export function demoInventory(): InventoryView {
  const { ocid, name, imageUrl, worldKey } = KANG_EUNHO
  return {
    cells: buildInventoryCells({
      pendingDrops: [],
      hunts: [
        {
          itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY,
          owner: { key: `character:${ocid}:${worldKey}`, faceOcid: ocid, ocids: [ocid], untracked: [] },
          quantity: DEMO_FRAGMENTS - DEMO_SOLD_FRAGMENTS,
        },
      ],
      items: [],
      faceOf: () => ocid,
      dropFaceOf: () => ocid,
    }),
    faces: { [ocid]: { name, imageUrl, unavailable: false } },
    owners: {},
  }
}
