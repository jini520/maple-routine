/**
 * 지출 기타 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 다른 분류에 안 드는 지출이다. 캐시는 여기서만 사고 통화도 여기서만 고른다. 금액 × 수량이고, 큰 숫자는 그 곱을 메소 축으로 옮긴
 * 값이다. 캐시는 환산하지 않아 친 곱과 `원` 이 그대로 선다.
 */
import { useState } from 'react'

import { unitOfCurrency, type FreeCurrency } from '../../lib/cashbook/free-currency'
import { mesoMarketFeeOf, spentPointToMeso } from '../../lib/cashbook/spend-catalog'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { SpendRecord } from '../../storage/spend'
import { ownerFieldsOf, ownerValueOf } from './owner-value'
import type { SpendDraft } from './records'
import { useCountField } from './use-count-field'

/** 고쳐 열 때 친 값을 되짚는 금액. `금액 = 저장된 총액 ÷ 수량` 이다 */
function typedTextOf(editing: SpendRecord | undefined): string {
  if (editing === undefined) return ''
  const total = editing.mesoAmount ?? editing.pointAmount ?? editing.cashAmount ?? 0
  return mesoTextOf(Math.round(total / (editing.quantity ?? 1)))
}

/** 고쳐 열 때는 찬 칸이 통화를 되짚는다. 캐시 칸이 차 있으면 캐시로 열려야 그 값이 안 사라진다 */
function currencyOf(editing: SpendRecord | undefined): FreeCurrency {
  if (editing?.cashAmount != null) return 'cash'
  if (editing?.pointAmount != null) return 'point'
  return 'meso'
}

/**
 * 지출 기타 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param lastPointRate 마지막으로 쓴 메소마켓 시세. 메포로 적을 때의 기본값이고, 고칠 때는 그 기록의 시세가 먼저다
 * @example const form = useEtcSpendForm(props.editing, { lastPointRate, dateKey })
 */
export function useEtcSpendForm(editing: SpendRecord | undefined, options: { readonly lastPointRate: number | null; readonly dateKey: string }) {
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
  const typedRate = Number(rateText)
  const rate = usesPoint && rateText !== '' && Number.isFinite(typedRate) ? typedRate : null
  /** 언제나 곱한다. 금액 × 수량 */
  const amount = mesoValueOf(typedText) * quantity
  /** 메포 지출을 메소 축으로. 적힌 수수료율을 지킨다. 새 기록은 지금 규칙의 요율이다 */
  const pointMeso = spentPointToMeso(amount, rate ?? 0, mesoMarketFeeOf(editing?.mesoMarketFeePercent))
  // 메포를 쓰는데 시세가 없으면 막는다. 저장하면 영영 메소로 표시할 수 없는 행이 된다.
  const blocked = usesPoint && (rate === null || rate <= 0)
  const canSave = owner !== null && amount > 0 && !blocked
  const trimmed = name.trim()
  const draft: SpendDraft = {
    ...ownerFieldsOf(owner),
    spentOn: options.dateKey,
    category: 'etc',
    item: trimmed === '' ? null : trimmed,
    // 직접 친 이름이라 가리킬 key 가 없다.
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    // 곱한 총액만 남기면 고쳐 열 때 되짚을 길이 없다.
    quantity,
    // 통화가 갈리는 분류에서는 고른 통화의 칸에만 담는다.
    mesoAmount: currency === 'meso' ? amount : null,
    tariffMeso: null,
    pointAmount: usesPoint ? amount : null,
    pointPer100mMeso: usesPoint ? rate : null,
    cashAmount: currency === 'cash' ? amount : null,
    hexa: null,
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
    figure:
      currency === 'cash' ? { value: amount, unit: unitOfCurrency(currency) } : { value: usesPoint ? pointMeso : amount, unit: '메소' },
    canSave,
    draft,
  }
}
