/**
 * 아이템 넣기 폼의 상태. 주인(메이플 ID · 월드) → 아이템 → 수량 차례다. 앱 시트와 웹 창이 같은 보기 · 같은 저장 값을 쓰도록 한 자리에 둔다.
 *
 * 종류는 고르지 않고 고른 아이템의 종류로, 특수스킬 반지는 고른 줄의 레벨로 적는다. 목록에 없는 아이템은 넣을 수 없다.
 */
import { useEffect, useState } from 'react'

import { countsQuantity } from '../../lib/cashbook/categories'
import { mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { NewInventoryItem } from '../../storage/inventory'
import type { CatalogItem } from './catalog'
import { loadInventoryOwners, type InventoryOwner } from './load'

/** 보기 하나의 값. 같은 메이플 ID 라도 월드가 다르면 보기가 따로 서서 둘을 함께 든다 */
export function inventoryOwnerKeyOf(owner: Pick<InventoryOwner, 'accountId' | 'worldKey'>): string {
  return `${owner.accountId}|${owner.worldKey}`
}

/**
 * 넣기 창이 고를 메이플 ID · 월드 보기. 창을 열 때 한 번 읽고, 읽기 전과 실패하면 빈 목록이다
 * @example const owners = useInventoryOwners()
 */
export function useInventoryOwners(): readonly InventoryOwner[] {
  const [owners, setOwners] = useState<readonly InventoryOwner[]>([])
  useEffect(() => {
    void loadInventoryOwners(new Date()).then(setOwners, () => undefined)
  }, [])
  return owners
}

/** 넣기 폼의 처음 값. 다 고른 창을 그리는 화면 캔버스가 준다 */
export interface InventoryAddInitial {
  readonly ownerKey: string
  readonly item: CatalogItem
  readonly quantityText: string
}

/**
 * @param owners 고를 메이플 ID · 월드 보기
 * @param initial 처음 값. 없으면 아무것도 고르지 않은 채 연다
 * @example const form = useInventoryAddForm(useInventoryOwners())
 */
export function useInventoryAddForm(owners: readonly InventoryOwner[], initial?: InventoryAddInitial) {
  const [ownerKey, setOwnerKey] = useState<string | null>(initial?.ownerKey ?? null)
  const [item, setItem] = useState<CatalogItem | null>(initial?.item ?? null)
  const [quantityText, setQuantityText] = useState(initial?.quantityText ?? '')

  const owner = owners.find((each) => inventoryOwnerKeyOf(each) === ownerKey) ?? null
  /** 수량 칸이 서는가. 아이템을 고른 뒤 소비 · 기타 · 캐시일 때만이다 */
  const counts = item !== null && countsQuantity(item.kind)
  const quantity = counts ? mesoValueOf(quantityText) : 1
  const draft: NewInventoryItem | null =
    owner === null || item === null || quantity <= 0
      ? null
      : {
          accountId: owner.accountId,
          worldKey: owner.worldKey,
          itemKey: item.itemKey,
          itemKindKey: item.kind,
          quantity,
          ringLevel: item.ringLevel,
        }

  return {
    owners,
    ownerKey,
    setOwnerKey,
    item,
    setItem,
    quantityText,
    setQuantityText,
    counts,
    /** 다 채웠으면 넣을 줄, 아니면 `null` 이다 */
    draft,
  }
}
