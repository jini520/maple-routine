import { NEXT_CORE, ULTIMA_CORE } from '../../../__fixtures__/game-data/core-regions'
import type { BossDropRecord } from '../../../storage/boss-drops'
import { SOL_ERDA_FRAGMENT_ITEM_KEY, type InventoryItem } from '../../../storage/inventory'
import { buildInventoryCells, inventoryCellKeyOf, inventoryMenuOf } from '../cells'
import type { HuntOwner } from '../hunt-owners'

function drop(id: string, itemKey: string, category: BossDropRecord['category'], ocid = 'ocid-a'): BossDropRecord {
  return { dropRecordId: id, ocid, itemKey, category, quantity: 1, priceState: null, ringLevel: null } as BossDropRecord
}

function item(id: string, itemKey: string, itemKindKey: string, remaining: number, accountId = 'maple-a'): InventoryItem {
  return { id, accountId, worldKey: 'scania', itemKey, itemKindKey, quantity: remaining, used: 0, purchased: 0, remaining, ringLevel: null }
}

const faceOf = (accountId: string): string | null => ({ 'maple-a': 'ocid-a', 'maple-b': 'ocid-b' })[accountId] ?? null

/** 드롭을 가진 캐릭터의 칸에 보일 얼굴. `ocid-gone` 은 캐릭터 관리에서 뺀 캐릭터이고, `ocid-lost` 는 대표 캐릭터를 정할 수 없는 뺀 캐릭터다 */
const dropFaceOf = (ocid: string): string | null => ({ 'ocid-a': 'ocid-a', 'ocid-b': 'ocid-b', 'ocid-gone': 'ocid-a' })[ocid] ?? null

const MAIN: HuntOwner = { key: 'maple-a/scania', faceOcid: 'ocid-a', ocids: ['ocid-a'], untracked: [] }
const SUB: HuntOwner = { key: 'maple-b/scania', faceOcid: 'ocid-b', ocids: ['ocid-b'], untracked: [] }

describe('buildInventoryCells', () => {
  it('보스 드롭은 드롭 하나가 칸 하나이고 드롭을 가진 캐릭터의 얼굴이 선다', () => {
    const cells = buildInventoryCells({
      pendingDrops: [drop('d1', 'stone', 'consumable', 'ocid-a'), drop('d2', 'stone', 'consumable', 'ocid-b')],
      hunts: [],
      items: [],
      faceOf,
      dropFaceOf,
    })

    expect(cells.map((cell) => [cell.kind, cell.faceOcid])).toEqual([
      ['drop', 'ocid-a'],
      ['drop', 'ocid-b'],
    ])
  })

  // 인벤토리에서 캐릭터는 어느 창고의 아이템인지 보이는 표시다. 보일 대표 캐릭터가 없으면 그 월드의 캐릭터를 다시 관리할 때까지 서지 않는다.
  it('캐릭터 관리에서 뺀 캐릭터의 드롭은 대표 캐릭터의 얼굴로 서고, 얼굴을 정할 수 없는 드롭과 넣은 아이템은 칸이 되지 않는다', () => {
    const cells = buildInventoryCells({
      pendingDrops: [drop('d1', 'stone', 'consumable', 'ocid-gone'), drop('d2', 'stone', 'consumable', 'ocid-lost')],
      hunts: [],
      items: [item('i1', 'stone', 'consumable', 1, 'maple-c')],
      faceOf,
      dropFaceOf,
    })

    expect(cells.map((cell) => [cell.kind, cell.kind === 'drop' ? cell.drop.ocid : null, cell.faceOcid])).toEqual([['drop', 'ocid-gone', 'ocid-a']])
  })

  it('넣은 아이템은 메이플 ID · 월드마다 칸이 따로 서고 그 주인의 대표 얼굴이 선다', () => {
    const cells = buildInventoryCells({
      pendingDrops: [],
      hunts: [],
      items: [item('i1', 'stone', 'consumable', 1, 'maple-a'), item('i2', 'stone', 'consumable', 1, 'maple-b')],
      faceOf,
      dropFaceOf,
    })

    expect(cells.map((cell) => [cell.kind, cell.count, cell.faceOcid])).toEqual([
      ['item', 1, 'ocid-a'],
      ['item', 1, 'ocid-b'],
    ])
  })

  // 반지 상자의 결과는 드롭 기록에 상자의 종류(소비)로 남는다. 그대로 쓰면 반지가 소비 칸에 서고 수량이 붙는다.
  it('아이템 목록에 있는 아이템은 목록의 종류로 서서 반지 상자의 반지가 장비 칸이고, 반지는 드롭 · 넣은 줄의 레벨을 든다', () => {
    const cells = buildInventoryCells({
      pendingDrops: [{ ...drop('d1', 'weapon_puff_l_ring', 'consumable'), ringLevel: 4 }, drop('d2', 'stone', 'consumable')],
      hunts: [],
      items: [{ ...item('i1', 'risk_taker_ring', 'equipment', 1), ringLevel: 2 }],
      faceOf,
      dropFaceOf,
    })

    expect(cells.map((cell) => [cell.itemKey, cell.itemKindKey, cell.ringLevel])).toEqual([
      ['weapon_puff_l_ring', 'equipment', 4],
      ['risk_taker_ring', 'equipment', 2],
      ['stone', 'consumable', null],
    ])
  })

  it('남은 개수가 0 인 넣은 아이템은 서지 않는다', () => {
    const cells = buildInventoryCells({ pendingDrops: [], hunts: [], items: [item('i1', 'stone', 'consumable', 0)], faceOf, dropFaceOf })

    expect(cells).toEqual([])
  })

  it('사냥 조각은 메이플 ID · 월드마다 칸이 서고 그 주인의 얼굴이 서며, 기타 조각은 주인마다 칸이다. 칸 안에 경로를 적는다', () => {
    const cells = buildInventoryCells({
      pendingDrops: [],
      hunts: [
        { itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY, owner: MAIN, quantity: 1240 },
        { itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY, owner: SUB, quantity: 120 },
      ],
      items: [item('f1', SOL_ERDA_FRAGMENT_ITEM_KEY, 'etc', 30)],
      faceOf,
      dropFaceOf,
    })

    expect(cells.map((cell) => [cell.kind, cell.count, cell.tag, cell.faceOcid])).toEqual([
      ['hunt', 1240, '사냥', 'ocid-a'],
      ['hunt', 120, '사냥', 'ocid-b'],
      ['item', 30, '기타', 'ocid-a'],
    ])
  })

  // 칸 key 가 겹치면 격자가 둘째 칸을 그리지 않고, 메뉴가 앞 칸의 것으로 열린다.
  it('사냥에서 얻은 코어는 코어와 주인마다 한 칸이고, 다른 경로로 넣은 같은 코어와 나란히 서며 칸 key 가 겹치지 않는다', () => {
    const cells = buildInventoryCells({
      pendingDrops: [],
      hunts: [
        { itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY, owner: MAIN, quantity: 7 },
        { itemKey: ULTIMA_CORE.key, owner: MAIN, quantity: 42 },
        { itemKey: ULTIMA_CORE.key, owner: SUB, quantity: 5 },
        { itemKey: NEXT_CORE.key, owner: MAIN, quantity: 17 },
      ],
      items: [item('c1', ULTIMA_CORE.key, 'etc', 3)],
      faceOf,
      dropFaceOf,
    })

    expect(cells.map((cell) => [cell.kind, cell.itemKey, cell.count, cell.tag, cell.faceOcid])).toEqual([
      ['hunt', SOL_ERDA_FRAGMENT_ITEM_KEY, 7, '사냥', 'ocid-a'],
      ['hunt', ULTIMA_CORE.key, 42, '사냥', 'ocid-a'],
      ['hunt', ULTIMA_CORE.key, 5, '사냥', 'ocid-b'],
      ['item', ULTIMA_CORE.key, 3, null, 'ocid-a'],
      ['hunt', NEXT_CORE.key, 17, '사냥', 'ocid-a'],
    ])
    expect(new Set(cells.map(inventoryCellKeyOf)).size).toBe(5)
  })

  it('종류는 장비 · 소비 · 기타 · 캐시 차례이고, 같은 종류 안에서는 같은 아이템 칸이 붙어 선다', () => {
    const cells = buildInventoryCells({
      pendingDrops: [drop('d1', 'stone', 'consumable'), drop('d2', 'belt', 'equipment')],
      hunts: [],
      items: [item('i1', 'cube', 'cash', 2), item('i2', 'scroll', 'consumable', 1), item('i3', 'stone', 'consumable', 1)],
      faceOf,
      dropFaceOf,
    })

    expect(cells.map((cell) => `${cell.itemKindKey}:${cell.itemKey}`)).toEqual([
      'equipment:belt',
      'consumable:stone',
      'consumable:stone',
      'consumable:scroll',
      'cash:cube',
    ])
  })
})

describe('inventoryMenuOf', () => {
  it('보스 드롭은 판매 · 기록 안함, 사냥 조각은 판매, 넣은 아이템은 판매 · 수정 · 삭제다', () => {
    expect(inventoryMenuOf({ kind: 'drop', itemKindKey: 'equipment' })).toEqual(['판매', '기록 안함'])
    expect(inventoryMenuOf({ kind: 'hunt', itemKindKey: 'etc' })).toEqual(['판매'])
    expect(inventoryMenuOf({ kind: 'item', itemKindKey: 'consumable' })).toEqual(['판매', '수정', '삭제'])
  })

  it('넣은 장비는 늘 하나라 고칠 개수가 없어 판매 · 삭제만 선다', () => {
    expect(inventoryMenuOf({ kind: 'item', itemKindKey: 'equipment' })).toEqual(['판매', '삭제'])
  })
})
