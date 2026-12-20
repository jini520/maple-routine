/**
 * 인벤토리 격자의 칸. 미입력 보스 드롭 · 사냥 조각과 코어 · 넣은 아이템을 게임 인벤토리처럼 아이템 칸으로 세운다.
 */
import { ITEM_KIND_KEYS, itemKindNameOf, type ItemKindKey } from '../../lib/cashbook/categories'
import { findHuntCore } from '../../lib/cashbook/hunting-grounds'
import type { BossDropRecord } from '../../storage/boss-drops'
import { SOL_ERDA_FRAGMENT_ITEM_KEY, type InventoryItem } from '../../storage/inventory'
import { catalogKindOf } from './catalog'

interface CellBase {
  itemKey: string
  itemKindKey: ItemKindKey
  /** 칸에 서는 개수 */
  count: number
  /** 특수스킬 반지의 레벨. 칸 오른쪽 아래 배지로 선다 */
  ringLevel: number | null
  /** 칸 왼쪽 위의 얼굴. 보스 드롭은 드롭을 가진 캐릭터, 넣은 아이템은 그 메이플 ID · 월드의 대표 캐릭터 */
  faceOcid: string | null
  /** 칸 오른쪽 위의 경로 글자. 솔 에르다 조각은 `사냥` · `기타` 로 가르고, 사냥에서 얻은 코어는 `사냥` 이다 */
  tag: '사냥' | '기타' | null
}

export type InventoryCell =
  | (CellBase & { kind: 'drop'; drop: BossDropRecord })
  | (CellBase & { kind: 'hunt' })
  | (CellBase & { kind: 'item'; item: InventoryItem })

export type InventoryCellKind = InventoryCell['kind']

/** 격자 위의 탭. `전체` 와 아이템 종류 넷이다 */
export type InventoryTab = 'all' | ItemKindKey

export const INVENTORY_TABS: readonly InventoryTab[] = ['all', ...ITEM_KIND_KEYS]

export function inventoryTabLabelOf(tab: InventoryTab): string {
  return tab === 'all' ? '전체' : itemKindNameOf(tab)
}

/** 그 탭에 서는 칸. 차례는 그대로다 */
export function cellsOfInventoryTab(cells: readonly InventoryCell[], tab: InventoryTab): readonly InventoryCell[] {
  return tab === 'all' ? cells : cells.filter((cell) => cell.itemKindKey === tab)
}

/** 칸 하나의 key. 같은 아이템의 칸이 여럿이어도 드롭 기록 · 넣은 줄마다 다르다. 사냥 조각과 코어는 아이템마다 한 칸이다 */
export function inventoryCellKeyOf(cell: InventoryCell): string {
  if (cell.kind === 'drop') return `drop-${cell.drop.dropRecordId}`
  if (cell.kind === 'item') return `item-${cell.item.id}`
  return `hunt-${cell.itemKey}`
}

/** 팝오버의 글자. 칸에 따라 다르다. 장비는 늘 하나라 고칠 개수가 없어 `수정` 이 없다. */
export function inventoryMenuOf(cell: Pick<InventoryCell, 'kind' | 'itemKindKey'>): readonly string[] {
  if (cell.kind === 'drop') return ['판매', '기록 안함']
  if (cell.kind === 'hunt') return ['판매']
  return cell.itemKindKey === 'equipment' ? ['판매', '삭제'] : ['판매', '수정', '삭제']
}

/**
 * 아이템 목록에 없는 드롭의 종류. 드롭 표의 장비 · 소비는 같은 이름의 가계부 종류로 선다. 고정 드롭은 기타 칸에 선다.
 * 상자에서 나온 드롭은 상자의 종류(소비)로 저장돼 있어 목록의 종류가 먼저다.
 */
function dropKindOf(category: BossDropRecord['category']): ItemKindKey {
  if (category === 'equipment') return 'equipment'
  if (category === 'consumable') return 'consumable'
  return 'etc'
}

/** 드롭 아이템의 종류. 아이템 목록의 종류가 먼저이고, 목록에 없으면 드롭 표의 분류로 정한다. 거래 내역도 같은 판정을 쓴다. */
export function dropItemKindOf(drop: Pick<BossDropRecord, 'itemKey' | 'category'>): ItemKindKey {
  return (drop.itemKey === null ? null : catalogKindOf(drop.itemKey)) ?? dropKindOf(drop.category)
}

function itemKindOf(key: string): ItemKindKey {
  return (ITEM_KIND_KEYS as readonly string[]).includes(key) ? (key as ItemKindKey) : 'etc'
}

function huntCellOf(itemKey: string, itemKindKey: ItemKindKey, count: number): InventoryCell {
  return { kind: 'hunt', itemKey, itemKindKey, count, ringLevel: null, faceOcid: null, tag: '사냥' }
}

/**
 * 격자의 칸 차례. 종류는 장비 · 소비 · 기타 · 캐시 차례이고, 같은 종류 안에서는 같은 아이템의 칸이 붙어 선다. 아이템끼리는
 * 처음 나온 차례(보스 드롭 · 사냥 조각과 코어 · 넣은 아이템)다.
 *
 * @param input.huntFragments 보유가 1개 이상인 캐릭터의 사냥 조각 합
 * @param input.huntCores 코어마다 같은 합. 낮은 지역의 코어가 먼저다
 * @param input.faceOf 넣은 아이템의 메이플 ID · 월드에 얼굴을 보일 캐릭터
 */
export function buildInventoryCells(input: {
  pendingDrops: readonly BossDropRecord[]
  huntFragments: number
  huntCores: readonly { readonly itemId: string; readonly quantity: number }[]
  items: readonly InventoryItem[]
  faceOf: (accountId: string, worldKey: string) => string | null
}): InventoryCell[] {
  const cells: InventoryCell[] = [
    ...input.pendingDrops
      .filter((drop) => drop.itemKey !== null)
      .map(
        (drop): InventoryCell => ({
          kind: 'drop',
          drop,
          itemKey: drop.itemKey!,
          itemKindKey: dropItemKindOf(drop),
          count: drop.quantity,
          ringLevel: drop.ringLevel,
          faceOcid: drop.ocid,
          tag: null,
        }),
      ),
    ...(input.huntFragments > 0 ? [huntCellOf(SOL_ERDA_FRAGMENT_ITEM_KEY, 'etc', input.huntFragments)] : []),
    ...input.huntCores.flatMap(({ itemId, quantity }) => {
      const core = findHuntCore(itemId)
      return core === null ? [] : [huntCellOf(core.key, catalogKindOf(core.key) ?? 'etc', quantity)]
    }),
    ...input.items
      .filter((item) => item.remaining > 0)
      .map(
        (item): InventoryCell => ({
          kind: 'item',
          item,
          itemKey: item.itemKey,
          itemKindKey: catalogKindOf(item.itemKey) ?? itemKindOf(item.itemKindKey),
          count: item.remaining,
          ringLevel: item.ringLevel,
          faceOcid: input.faceOf(item.accountId, item.worldKey),
          tag: item.itemKey === SOL_ERDA_FRAGMENT_ITEM_KEY ? '기타' : null,
        }),
      ),
  ]
  return ITEM_KIND_KEYS.flatMap((kind) => {
    const ofKind = cells.filter((cell) => cell.itemKindKey === kind)
    const keys = [...new Set(ofKind.map((cell) => cell.itemKey))]
    return keys.flatMap((key) => ofKind.filter((cell) => cell.itemKey === key))
  })
}
