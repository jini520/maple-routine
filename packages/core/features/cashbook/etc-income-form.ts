/**
 * 수입 기타 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 금액 × 수량이다. 통화는 메소 · 메포 · 캐시 셋이고 메포는 시세로 메소 축에 옮긴다. 큰 숫자는 그 곱을 메소 축으로 옮긴 값이고
 * 못 친다. 캐시만 환산 밖이라 친 값과 `원` 이 그대로 선다.
 */
import { useState } from 'react'

import { unitOfCurrency, type FreeCurrency } from '../../lib/cashbook/free-currency'
import { pointToMeso } from '../../lib/cashbook/spend-catalog'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { IncomeRecord } from '../../storage/income'
import { ownerFieldsOf, ownerValueOf } from './owner-value'
import type { IncomeDraft } from './records'
import { useCountField } from './use-count-field'

/**
 * 고쳐 열 때 친 값을 되짚는 금액. `금액 = 저장된 총액 ÷ 수량` 이다.
 *
 * `quantity` 가 없던 시절의 행은 `null` 이라 수량 1 로 열리고, 그 행은 총액이 곧 금액이다.
 */
function typedTextOf(editing: IncomeRecord | undefined): string {
  if (editing === undefined) return ''
  const total = editing.mesoAmount ?? editing.pointAmount ?? editing.cashAmount ?? 0
  return mesoTextOf(Math.round(total / (editing.quantity ?? 1)))
}

/** 고쳐 열 때는 찬 칸이 통화를 되짚는다. 캐시 칸이 차 있으면 캐시로 열려야 그 값이 안 사라진다 */
function currencyOf(editing: IncomeRecord | undefined): FreeCurrency {
  if (editing?.cashAmount != null) return 'cash'
  if (editing?.pointAmount != null) return 'point'
  return 'meso'
}

/**
 * 기타 수입 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param lastPointRate 마지막으로 쓴 메소마켓 시세. 메포로 적을 때의 기본값
 * @example const form = useEtcIncomeForm(props.editing, { lastPointRate, dateKey })
 */
export function useEtcIncomeForm(editing: IncomeRecord | undefined, options: { readonly lastPointRate: number | null; readonly dateKey: string }) {
  /** 고른 캐릭터나 메이플 ID(`ownerValueOf`). 새 기록은 빈 채로 열린다 */
  const [owner, setOwner] = useState<string | null>(ownerValueOf(editing))
  const [name, setName] = useState(editing?.item ?? '')
  const quantityField = useCountField(editing?.quantity)
  const [typedText, setTypedText] = useState(() => typedTextOf(editing))
  const [currency, setCurrency] = useState<FreeCurrency>(() => currencyOf(editing))
  /** 메포로 적을 때만 쓰는 시세. 지우는 중간 상태가 있어 글자로 든다 */
  const [rateText, setRateText] = useState((editing?.pointPer100mMeso ?? options.lastPointRate)?.toString() ?? '')

  const quantity = mesoValueOf(quantityField.text)
  const usesPoint = currency === 'point'
  const rate = /^\d+$/.test(rateText) && Number(rateText) > 0 ? Number(rateText) : null
  /** 언제나 곱한다. 지출 기타와 같은 식이다 */
  const amount = mesoValueOf(typedText) * quantity
  /** 집계(`incomeMesoOf`)와 같은 식으로 센 메소 축의 합계. 시트만 친 메포를 그대로 그리면 같은 기록이 두 자리에서 다른 수로 보인다 */
  const totalMeso = usesPoint ? pointToMeso(amount, rate ?? 0) : amount
  /** 붙일 곳을 골라야 하고, 메포로 적으면 시세가 있어야 한다 */
  const canSave = owner !== null && amount > 0 && (!usesPoint || rate !== null)
  const trimmed = name.trim()
  const draft: IncomeDraft = {
    ...ownerFieldsOf(owner),
    earnedOn: options.dateKey,
    category: 'etc',
    item: trimmed === '' ? null : trimmed,
    // 직접 친 이름이라 가리킬 key 가 없다.
    itemKey: null,
    // 통화가 갈리는 분류에서는 고른 통화의 칸에만 담는다.
    mesoAmount: currency === 'meso' ? amount : null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    pointAmount: currency === 'point' ? amount : null,
    pointPer100mMeso: currency === 'point' ? rate : null,
    cashAmount: currency === 'cash' ? amount : null,
    // 곱한 총액만 남기면 고쳐 열 때 되짚을 길이 없다.
    quantity,
    hunt: null,
    itemKind: null,
  }

  return {
    owner,
    setOwner,
    name,
    setName,
    quantity: quantityField,
    typedText,
    setTypedText,
    currency,
    setCurrency,
    rateText,
    setRateText,
    usesPoint,
    rate,
    /** 큰 숫자. 캐시는 친 값의 곱과 `원`, 그 밖은 메소 축의 합계와 `메소` 다 */
    figure: currency === 'cash' ? { value: amount, unit: unitOfCurrency(currency) } : { value: totalMeso, unit: '메소' },
    canSave,
    draft,
  }
}
