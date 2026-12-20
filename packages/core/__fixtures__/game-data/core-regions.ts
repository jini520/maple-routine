/**
 * 게임 데이터 표의 코어가 나오는 사냥 지역을 테스트가 고른 지역으로 바꾸는 도구. fixture 의 울티마 폴리스도 빠진다. 다음 지역이 더해진 표와
 * 코어가 아직 안 붙은 지역을 함께 보려는 것이다.
 */
import { huntingGroundsTable } from '../../lib/cashbook/hunting-grounds'
import { itemsTable } from '../../lib/item-catalog'
import type { HuntingRegionRow } from '../../types/game-data'

/** 더할 지역 하나. 사냥터는 지역마다 하나이고 key 는 `<지역 key>_ground` 다. */
export interface CoreRegionSeed {
  key: string
  name: string
  mobLevel: number
  core: { id: string; key: string; name: string; iconAssetId?: string } | null
}

export const ULTIMA_CORE = {
  id: 'i-core-ultima',
  key: 'authentic_core_ultima_polis',
  name: '어센틱코어 : 울티마 폴리스',
  iconAssetId: 'a-core-ultima',
}
export const NEXT_CORE = { id: 'i-core-next', key: 'authentic_core_next', name: '어센틱코어 : 다음 지역', iconAssetId: 'a-core-next' }

export const ULTIMA_POLIS: CoreRegionSeed = { key: 'ultima_polis', name: '울티마 폴리스', mobLevel: 300, core: ULTIMA_CORE }
export const NEXT_REGION: CoreRegionSeed = { key: 'next_region', name: '다음 지역', mobLevel: 305, core: NEXT_CORE }

/**
 * 코어가 나오는 지역 · 사냥터 · 코어 아이템을 준 것으로 바꾼다. 관리 화면에서 아이템을 더한 뒤 앱이 받는 표와 같은 모양이다.
 *
 * @returns 표를 되돌리는 함수
 * @example const restore = seedCoreRegions([ULTIMA_POLIS])
 */
export function seedCoreRegions(seeds: readonly CoreRegionSeed[]): () => void {
  const grounds = huntingGroundsTable.get()
  const items = itemsTable.get()
  const cores = seeds.flatMap((seed) => (seed.core === null ? [] : [seed.core]))
  const coreRegions = new Map(grounds.huntingRegions.flatMap((region) => (region.coreItemId ? [[region.id, region.coreItemId]] : [])))
  const replacedItems = new Set(coreRegions.values())
  const groundsKept = grounds.huntingGrounds.filter((ground) => !coreRegions.has(ground.regionId))
  itemsTable.set({
    ...items,
    items: [...items.items.filter((item) => !replacedItems.has(item.id)), ...cores.map((core) => ({ ...core, isDrop: false, isValuable: false, isEquipment: false }))],
  })
  huntingGroundsTable.set({
    ...grounds,
    huntingRegions: [
      ...grounds.huntingRegions.filter((region) => !coreRegions.has(region.id)),
      ...seeds.map(
        (seed): HuntingRegionRow => ({
          id: `r-${seed.key}`,
          key: seed.key,
          name: seed.name,
          forceType: 'authentic',
          ...(seed.core === null ? {} : { coreItemId: seed.core.id }),
        }),
      ),
    ],
    huntingGrounds: [
      ...groundsKept,
      ...seeds.map((seed) => ({
        id: `g-${seed.key}`,
        key: `${seed.key}_ground`,
        regionId: `r-${seed.key}`,
        name: `${seed.name} 사냥터`,
        requiredForce: 1000,
        mobQuantity: 40,
        isPopular: false,
      })),
    ],
    huntingGroundLevels: [
      ...grounds.huntingGroundLevels.filter((row) => groundsKept.some((ground) => ground.id === row.groundId)),
      ...seeds.map((seed) => ({ groundId: `g-${seed.key}`, mobLevel: seed.mobLevel })),
    ],
  })
  return () => {
    huntingGroundsTable.set(grounds)
    itemsTable.set(items)
  }
}
