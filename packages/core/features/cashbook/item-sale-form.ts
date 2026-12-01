/**
 * 아이템 판매 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 경매장이 3% 또는 5% 를 가져가므로 판 값과 번 돈이 다르다. 그래서 치는 자리는 금액 줄이고, 큰 숫자는 수수료를 뗀 못 치는 합계다.
 * 종류가 금액 칸과 수량을 정한다.
 *
 * | 종류 | 금액 칸 | 수량 |
 * |---|---|---|
 * | 장비 | `판매 대금` | 없다(하나를 판다) |
 * | 소비 · 기타 | `단가` | 단가 × 수량 |
 */
import { useState } from 'react'

import { countsQuantity, itemKinds, type ItemKindKey } from '../../lib/cashbook/categories'
import { netProceedsMeso } from '../../lib/cashbook/item-split'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import type { IncomeDraft } from './records'
import { useSaleFeeChoice } from './sale-fee-choice'
import { useCountField } from './use-count-field'
import { useItemPick } from './use-item-pick'

/**
 * 고쳐 열 때 친 값을 되짚는 판매 대금이나 단가. 행에 남는 것은 수수료를 뗀 합계라 뗀 몫을 되돌리고 수량으로 나눈다. 요율만 들고
 * 역산하면 내림 때문에 1 메소가 어긋난다.
 */
function typedTextOf(editing: IncomeRecord | undefined): string {
  if (editing === undefined) return ''
  const total = (editing.mesoAmount ?? 0) + (editing.saleFeeMeso ?? 0)
  return mesoTextOf(Math.round(total / (editing.quantity ?? 1)))
}

/**
 * 아이템 판매 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @example const form = useItemSaleForm(props.editing, props.dateKey)
 */
export function useItemSaleForm(editing: IncomeRecord | undefined, dateKey: string) {
  const [ocid, setOcid] = useState<string | null>(editing?.ocid ?? null)
  /** `null` 은 종류 칸이 생기기 전 행이고 장비다 */
  const [itemKind, setItemKind] = useState<ItemKindKey>(editing?.itemKind ?? itemKinds()[0]?.key ?? 'equipment')
  const quantityField = useCountField(editing?.quantity)
  const [typedText, setTypedText] = useState(() => typedTextOf(editing))
  const [memo, setMemo] = useState(editing?.memo ?? '')
  const fee = useSaleFeeChoice(editing, ocid, dateKey)
  // 목록에서 고르면 그 아이템의 종류로 바꾼다. 종류를 바꿀 때처럼 수량은 1 로 돌아간다.
  const item = useItemPick(editing, (kind) => {
    if (kind === itemKind) return
    setItemKind(kind)
    quantityField.reset()
  })

  const counts = countsQuantity(itemKind)
  const quantity = mesoValueOf(quantityField.text)
  /** 수수료를 떼기 전 합계 */
  const gross = counts ? mesoValueOf(typedText) * quantity : mesoValueOf(typedText)
  /** 분배 계산기의 계산을 그대로 부른다. 수수료 쪽을 내림한다(손에 남는 쪽이 커진다) */
  const net = fee.percent === null ? gross : netProceedsMeso(gross, fee.percent)
  // 요율을 캐릭터가 속한 ID 의 등급에서 찾아 캐릭터를 골라야 저장된다.
  const canSave = gross > 0 && ocid !== null && fee.ready
  const draft: IncomeDraft = {
    ocid,
    earnedOn: dateKey,
    category: 'item_sale',
    // 빈 칸은 `null` 이다. 빈 문자열을 넣으면 적었는데 비어 있다와 안 적었다가 같아진다.
    ...item.fields,
    // 수수료를 뗀 값이다. 집계가 보는 칸이 이것 하나다.
    mesoAmount: net,
    saleFeePercent: fee.percent,
    saleFeeMeso: fee.percent === null ? null : gross - net,
    saleFeeAuto: fee.auto,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    // 곱했을 때만 싣는다. 장비 행의 `null` 이 곧 하나를 판 행이다.
    quantity: counts ? quantity : null,
    itemKind,
    hunt: null,
    memo,
  }

  /** 종류를 이름으로 고른다. 수량은 1 로 돌아가고 친 금액은 남는다. 수량 1 이면 판매 대금과 단가가 같은 값이다 */
  function selectItemKind(name: string): void {
    const next = itemKinds().find((each) => each.name === name)?.key
    if (next === undefined) return
    setItemKind(next)
    quantityField.reset()
  }

  return {
    ocid,
    setOcid,
    item,
    /** 목록에 없는 이름을 쳤을 때만 종류 칸이 선다. 목록에서 고른 아이템은 종류가 정해져 있다 */
    showsKind: item.picked === null && item.name !== '',
    itemKind,
    selectItemKind,
    counts,
    amountLabel: counts ? '단가' : '판매 대금',
    quantity: quantityField,
    typedText,
    setTypedText,
    fee,
    memo,
    setMemo,
    net,
    canSave,
    draft,
  }
}
