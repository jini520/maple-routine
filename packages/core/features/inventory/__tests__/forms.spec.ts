// 인벤토리 판매 · 수정 · 넣기 폼의 상태. 앱의 시트와 웹의 창이 같은 훅을 쓴다. 저장할 기록의 모양이 갈리면 같은 칸을 판 기록이
// 플랫폼마다 다른 표에 남는다.
jest.mock('../load', () => ({
  loadInventoryOwners: jest.fn(async () => [
    { accountId: 'maple-a', worldKey: 'scania', mapleIdName: '메이플ID-a', characterName: '낮잠곰', label: '메이플ID-a · 스카니아' },
    { accountId: 'maple-a', worldKey: 'bera', mapleIdName: '메이플ID-a', characterName: '단풍줍기', label: '메이플ID-a · 베라' },
  ]),
}))

import { act, renderHook } from '@testing-library/react-native'

import type { CatalogItem } from '../catalog'
import { inventoryOwnerKeyOf, useInventoryAddForm, useInventoryOwners } from '../add-form'
import { useInventoryEditForm } from '../edit-form'
import { useInventorySaleForm, type InventoryItemCell } from '../sale-form'

function itemCell(over: Partial<InventoryItemCell['item']> & { itemKindKey?: InventoryItemCell['itemKindKey'] } = {}): InventoryItemCell {
  const { itemKindKey = 'consumable', ...item } = over
  const stored = {
    id: 'item-1',
    accountId: 'maple-a',
    worldKey: 'scania',
    itemKey: 'stone',
    itemKindKey,
    quantity: 5,
    used: 0,
    purchased: 0,
    remaining: 5,
    ringLevel: null,
    ...item,
  }
  return { kind: 'item', item: stored, itemKey: stored.itemKey, itemKindKey, count: stored.remaining, ringLevel: null, faceOcid: 'ocid-face', tag: null }
}

/** 등급을 모르는 테스트에서는 자동 수수료가 서지 않는다. 수수료를 끄면 뗀 것 없이 저장된다 */
async function feeOff(result: { current: ReturnType<typeof useInventorySaleForm> }): Promise<void> {
  await act(() => result.current.fee.row.onAutoChange(false))
}

describe('인벤토리 판매 폼', () => {
  // 넣은 아이템을 판 기록은 그 줄을 가리켜 남은 개수에서 빠진다. 캐릭터가 아니라 칸 주인의 메이플 ID 로 적는다.
  it('넣은 아이템은 그 줄과 메이플 ID 로 적고, 단가 × 수량이 합계다', async () => {
    const { result } = await renderHook(() => useInventorySaleForm(itemCell(), '2026-12-01'))
    await feeOff(result)
    await act(() => {
      result.current.setPriceText('1000000')
      result.current.setQuantityText('3')
    })

    expect(result.current.canSave).toBe(true)
    expect(result.current.net).toBe(3_000_000)
    expect(result.current.draft).toMatchObject({ ocid: null, accountId: 'maple-a', category: 'item_sale', itemKey: 'stone', quantity: 3, inventoryItemId: 'item-1' })
    expect(result.current.draft).not.toHaveProperty('otherFragmentUse')
  })

  // 기타 조각은 메이플 ID · 월드마다 모아 세어 조각 사용으로 빠진다. 판 조각의 월드를 기록의 월드로 적어야 그 칸에서 빠진다.
  it('기타 조각은 줄 대신 조각 사용과 월드로 적는다', async () => {
    const cell = itemCell({ itemKey: 'sol_erda_fragment', itemKindKey: 'etc', worldKey: 'bera' })
    const { result } = await renderHook(() => useInventorySaleForm(cell, '2026-12-01'))
    await feeOff(result)
    await act(() => {
      result.current.setPriceText('5000000')
      result.current.setQuantityText('2')
    })

    expect(result.current.title).toBe('기타 조각 판매')
    expect(result.current.priceLabel).toBe('개당 가격')
    expect(result.current.draft).toMatchObject({
      worldKey: 'bera',
      otherFragmentUse: { accountId: 'maple-a', worldKey: 'bera', fragments: 2 },
    })
    expect(result.current.draft).not.toHaveProperty('inventoryItemId')
  })

  it('장비는 판매 대금 하나이고 수량 없이 하나를 판 행이다', async () => {
    const { result } = await renderHook(() => useInventorySaleForm(itemCell({ itemKindKey: 'equipment', remaining: 1 }), '2026-12-01'))
    await feeOff(result)
    await act(() => result.current.setPriceText('3200000000'))

    expect(result.current.priceLabel).toBe('판매 대금')
    expect(result.current.canSave).toBe(true)
    expect(result.current.draft.quantity).toBeNull()
  })

  it('남은 것보다 많이는 팔 수 없다', async () => {
    const { result } = await renderHook(() => useInventorySaleForm(itemCell(), '2026-12-01'))
    await feeOff(result)
    await act(() => {
      result.current.setPriceText('1000')
      result.current.setQuantityText('6')
    })

    expect(result.current.canSave).toBe(false)
  })
})

describe('인벤토리 수정 폼', () => {
  // 0 개는 삭제이고 삭제는 확인을 묻는다. 구매로 보관한 몫은 그 구매 기록이 정한다.
  it('남은 개수에서 시작하고, 1 아래나 아직 남은 구매 보관 몫 아래로는 고치지 못한다', async () => {
    const { result } = await renderHook(() => useInventoryEditForm(itemCell({ purchased: 4, used: 1 })))
    expect(result.current.quantityText).toBe('5')
    expect(result.current.canSave).toBe(false)

    await act(() => result.current.setQuantityText('2'))
    expect(result.current.canSave).toBe(false)
    await act(() => result.current.setQuantityText('3'))
    expect(result.current.canSave).toBe(true)
  })
})

describe('인벤토리 넣기 폼', () => {
  const 장비: CatalogItem = { key: 'risk_taker_ring@4', itemKey: 'risk_taker_ring', name: '리스크테이커 링 Lv.4', kind: 'equipment', ringLevel: 4 }
  const 소비: CatalogItem = { key: 'stone', itemKey: 'stone', name: '돌', kind: 'consumable', ringLevel: null }

  it('주인과 아이템을 골라야 넣고, 장비는 수량 칸 없이 하나를 레벨째 넣는다', async () => {
    const { result } = await renderHook(() => useInventoryAddForm(useInventoryOwners()))
    expect(result.current.owners.map(inventoryOwnerKeyOf)).toEqual(['maple-a|scania', 'maple-a|bera'])

    await act(() => result.current.setItem(장비))
    expect(result.current.draft).toBeNull()
    await act(() => result.current.setOwnerKey('maple-a|bera'))

    expect(result.current.counts).toBe(false)
    expect(result.current.draft).toEqual({ accountId: 'maple-a', worldKey: 'bera', itemKey: 'risk_taker_ring', itemKindKey: 'equipment', quantity: 1, ringLevel: 4 })
  })

  it('소비 · 기타 · 캐시는 수량을 쳐야 넣는다', async () => {
    const { result } = await renderHook(() => useInventoryAddForm(useInventoryOwners()))
    await act(() => {
      result.current.setOwnerKey('maple-a|scania')
      result.current.setItem(소비)
    })
    expect(result.current.counts).toBe(true)
    expect(result.current.draft).toBeNull()

    await act(() => result.current.setQuantityText('7'))
    expect(result.current.draft).toMatchObject({ itemKey: 'stone', itemKindKey: 'consumable', quantity: 7 })
  })
  // 웹 창은 보기를 배선에서 받고, 화면 캔버스는 다 고른 창을 처음 값으로 연다. 처음 값이 폼 상태로 들지 않으면 캔버스의 창만 빈 채로 선다
  it('받은 보기와 처음 값으로 열면 고른 주인 · 아이템 · 수량으로 넣을 줄이 선다', async () => {
    const owners = [{ accountId: 'maple-b', worldKey: 'luna', mapleIdName: '메이플ID-b', characterName: '별빛', label: '메이플ID-b · 루나' }]
    const { result } = await renderHook(() => useInventoryAddForm(owners, { ownerKey: 'maple-b|luna', item: 소비, quantityText: '12' }))

    expect(result.current.owners).toBe(owners)
    expect(result.current.draft).toEqual({ accountId: 'maple-b', worldKey: 'luna', itemKey: 'stone', itemKindKey: 'consumable', quantity: 12, ringLevel: null })
  })
})
