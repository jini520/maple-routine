/**
 * 넣은 아이템 · 기타 조각 판매 폼의 상태. 앱 시트와 웹 창이 같은 칸 · 같은 저장 기록을 쓰도록 한 자리에 둔다.
 *
 * 가계부 `아이템 판매` 와 같은 칸(장비는 판매 대금, 나머지는 단가 × 수량, 수수료)과 판 날짜를 받는다. 칸이 주인 하나의 것이라 판 기록은
 * 그 메이플 ID 로 한 줄이다.
 */
import { useState } from 'react'

import { netProceedsMeso } from '../../lib/cashbook/item-split'
import { mesoValueOf } from '../../lib/meso-input/meso-pad'
import { SOL_ERDA_FRAGMENT_ITEM_KEY } from '../../storage/inventory'
import { dataStartFloorDateKey } from '../cashbook/range'
import { useDataStartDateStore } from '../data-start-date/store'
import type { IncomeDraft } from '../cashbook/records'
import { useSaleFeeChoice } from '../cashbook/sale-fee-choice'
import type { InventoryCell } from './cells'

/** 넣은 아이템 칸. 판매 · 수정 · 삭제가 받는 칸이다 */
export type InventoryItemCell = Extract<InventoryCell, { kind: 'item' }>

/**
 * 판매 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param todayDateKey 판 날짜의 처음 값이자 고를 수 있는 마지막 날
 * @example const form = useInventorySaleForm(cell, todayDateKey)
 */
export function useInventorySaleForm(cell: InventoryItemCell, todayDateKey: string) {
  const fragment = cell.itemKey === SOL_ERDA_FRAGMENT_ITEM_KEY
  const equipment = cell.itemKindKey === 'equipment'
  const [dateKey, setDateKey] = useState(todayDateKey)
  const [priceText, setPriceText] = useState('')
  const [quantityText, setQuantityText] = useState(equipment ? '1' : '')
  const [memo, setMemo] = useState('')
  // 그 메이플 ID · 월드의 캐릭터 하나로 등급을 찾는다. 등급은 메이플 ID 단위라 어느 캐릭터든 같다.
  const fee = useSaleFeeChoice(undefined, cell.faceOcid, dateKey)
  const startDateKey = useDataStartDateStore((state) => state.startDateKey)

  const quantity = equipment ? 1 : mesoValueOf(quantityText)
  const gross = equipment ? mesoValueOf(priceText) : mesoValueOf(priceText) * quantity
  const net = fee.percent === null ? gross : netProceedsMeso(gross, fee.percent)
  const canSave = gross > 0 && quantity > 0 && quantity <= cell.count && fee.ready
  const draft: IncomeDraft = {
    ocid: null,
    accountId: cell.item.accountId,
    earnedOn: dateKey,
    category: 'item_sale',
    item: null,
    itemKey: cell.itemKey,
    mesoAmount: net,
    saleFeePercent: fee.percent,
    saleFeeMeso: fee.percent === null ? null : gross - net,
    saleFeeAuto: fee.auto,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    // 장비 행의 `null` 이 곧 하나를 판 행이다. 가계부 아이템 판매와 같다.
    quantity: equipment ? null : quantity,
    itemKind: cell.itemKindKey,
    hunt: null,
    memo,
    // 기타 조각은 메이플 ID · 월드마다 모아 세어 조각 사용으로 적는다. 헥사 강화가 가져간 것과 한 표에서 센다. 조각 사용은
    // 개수만 적고 메이플 ID · 월드는 기록의 것이라, 판 조각의 월드를 기록의 월드로 적는다.
    ...(fragment
      ? {
          worldKey: cell.item.worldKey,
          otherFragmentUse: { accountId: cell.item.accountId, worldKey: cell.item.worldKey, fragments: quantity },
        }
      : { inventoryItemId: cell.item.id }),
  }

  return {
    fragment,
    equipment,
    title: fragment ? '기타 조각 판매' : '아이템 판매',
    priceLabel: equipment ? '판매 대금' : fragment ? '개당 가격' : '단가',
    countLabel: fragment ? '개수' : '수량',
    dateKey,
    setDateKey,
    /** 판 날짜로 고를 수 있는 가장 이른 날. 손으로 적는 기록은 기록 시작일 앞에 놓지 않는다 */
    floorDateKey: dataStartFloorDateKey(todayDateKey, startDateKey),
    priceText,
    setPriceText,
    quantityText,
    setQuantityText,
    memo,
    setMemo,
    fee,
    /** 수수료를 뗀 합계. 바닥의 큰 숫자다 */
    net,
    canSave,
    draft,
  }
}
