/**
 * 아이템 구매 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 종류가 금액 칸 · 수량 · 관세를 정한다.
 *
 * | 종류 | 금액 칸 | 수량 | 관세 |
 * |---|---|---|---|
 * | 장비 · 캐시 | `구매 비용` | 없다(하나를 산다) | 있다 |
 * | 소비 · 기타 | `단가` | 단가 × 수량 | 줄 자체가 없다 |
 *
 * 소비 · 기타는 월드 간 거래가 안 돼 관세가 없다. 통화는 언제나 메소다. 관세를 메소로 재므로 메포 칸이 없다.
 */
import { useEffect, useState } from 'react'

import { countsQuantity, hasTariff as kindHasTariff, itemKinds, type ItemKindKey } from '../../lib/cashbook/categories'
import { spendTariffPercent, withTariffMeso } from '../../lib/cashbook/spend-catalog'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { SpendRecord } from '../../storage/spend'
import { ownerFieldsOf, ownerValueOf } from './owner-value'
import type { SpendDraft } from './records'
import { useCountField } from './use-count-field'
import { useItemPick } from './use-item-pick'

/** 구매 캐릭터의 메이플 ID · 월드를 찾는 함수. 인벤토리에 보관할 주인이다 */
type StoreOwnerOf = (ocid: string) => { accountId: string; worldKey: string } | null

/**
 * 고쳐 열 때 친 값을 되짚는 단가나 구매 비용. `(저장된 총액 − 관세분) ÷ 수량` 이다. 총액을 그대로 친 값으로 삼으면 그 위에 관세를
 * 또 물린다. 저장된 총액이 `단가 × 수량 (+ 관세분)` 으로 만든 값이라 언제나 나누어떨어진다.
 */
function typedTextOf(editing: SpendRecord | undefined): string {
  if (editing === undefined) return ''
  const total = (editing.mesoAmount ?? 0) - (editing.tariffMeso ?? 0)
  return mesoTextOf(Math.round(total / (editing.quantity ?? 1)))
}

/**
 * 관세 세그먼트의 두 칸. `없음` 이 첫 칸이고 기본값이다. 요율은 `spendTariffPercent()` 하나에서 나온다. 여기 숫자를 적으면 참조표가
 * 바뀌는 날 글자와 셈이 갈린다.
 */
export function tariffOptions(): readonly [string, string] {
  return ['없음', `${spendTariffPercent()}%`]
}

/**
 * 아이템 구매 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param loadStoreOwnerOf 캐릭터의 메이플 ID · 월드를 찾는 함수를 읽는 콜백. 없거나 못 읽으면 보관 체크가 눌리지 않는다
 * @example const form = useItemBuyForm(props.editing, { dateKey, loadStoreOwnerOf })
 */
export function useItemBuyForm(
  editing: SpendRecord | undefined,
  options: { readonly dateKey: string; readonly loadStoreOwnerOf?: () => Promise<StoreOwnerOf> },
) {
  /** 고른 캐릭터나 메이플 ID(`ownerValueOf`). 새 기록은 빈 채로 열린다 */
  const [owner, setOwner] = useState<string | null>(ownerValueOf(editing))
  const quantityField = useCountField(editing?.quantity)
  const [typedText, setTypedText] = useState(() => typedTextOf(editing))
  const [hasTariff, setHasTariff] = useState(editing?.tariffMeso != null)
  const [memo, setMemo] = useState(editing?.memo ?? '')
  /** `null` 은 종류 칸이 생기기 전 행이고 장비다 */
  const [itemKind, setItemKind] = useState<ItemKindKey>(editing?.itemKind ?? itemKinds()[0]?.key ?? 'equipment')
  /**
   * 종류가 바뀌면 수량은 1 로, 관세는 꺼진다. 관세를 안 끄면 화면에 없는 값이 저장된다(소비 · 기타에는 그 줄이 없다). 친 금액은
   * 남긴다. 수량이 1 이면 장비의 금액과 소비의 단가가 같은 값이라 거짓이 되지 않는다.
   */
  function changeKind(next: ItemKindKey): void {
    setItemKind(next)
    quantityField.reset()
    setHasTariff(false)
  }
  // 목록에서 고르면 그 아이템의 종류로 바꾼다. 같은 종류의 아이템이면 친 수량 · 관세를 둔다.
  const item = useItemPick(editing, (kind) => {
    if (kind !== itemKind) changeKind(kind)
  })
  const [storeOwnerOf, setStoreOwnerOf] = useState<StoreOwnerOf | null>(null)
  const [store, setStore] = useState(editing?.inventoryItemId !== undefined)
  const { loadStoreOwnerOf } = options
  useEffect(() => {
    void loadStoreOwnerOf?.().then((ownerOf) => setStoreOwnerOf(() => ownerOf), () => undefined)
  }, [loadStoreOwnerOf])

  const ownerOcid = ownerFieldsOf(owner).ocid
  // 인벤토리는 목록에 있는 아이템만 받는다. 직접 친 이름은 보관할 수 없다.
  const storeOwner = item.picked !== null && ownerOcid !== null && storeOwnerOf !== null ? storeOwnerOf(ownerOcid) : null
  // 체크는 늘 서고, 보관할 수 없는 동안은 꺼진 채 눌리지 않는다.
  const stored = store && storeOwner !== null

  const typed = mesoValueOf(typedText)
  const quantity = mesoValueOf(quantityField.text)
  /** 곱할 것이 있는가. 장비는 하나를 사므로 없다 */
  const counts = countsQuantity(itemKind)
  /** 관세를 얹기 전의 값. 곱할 것이 없으면 친 값 그대로다 */
  const subtotal = counts ? typed * quantity : typed
  // 관세는 친 숫자를 안 바꾸고 큰 숫자에 더한다. 금액 자체를 고치면 껐다 켰다 할 때 8.5억 → 9.35억 → 10.28억 으로 부푼다.
  const tariffed = withTariffMeso(subtotal)
  const amount = hasTariff ? tariffed.mesoAmount : subtotal
  const canSave = owner !== null && subtotal > 0
  const draft: SpendDraft = {
    ...ownerFieldsOf(owner),
    spentOn: options.dateKey,
    category: 'item_purchase',
    ...item.fields,
    formItemKeys: null,
    itemKind,
    levelFrom: null,
    levelTo: null,
    // 수량은 곱할 것이 있을 때만 실린다. 그 `null` 이 곧 곱하지 않은 행이라는 사실이다.
    quantity: counts ? quantity : null,
    mesoAmount: amount,
    // 총액과 그 몫을 둘 다 박는다. 집계는 총액 한 칸만 본다.
    tariffMeso: hasTariff ? tariffed.tariffMeso : null,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    hexa: null,
    inventoryStore: stored && storeOwner !== null ? storeOwner : undefined,
    memo,
  }

  return {
    owner,
    setOwner,
    item,
    itemKind,
    /** 종류 칸이 서는가. 목록에서 고른 아이템은 종류가 정해져 있어 목록에 없는 이름을 쳤을 때만 선다 */
    showsKind: item.picked === null && item.name !== '',
    /** 종류 칸에서 이름으로 고른다 */
    selectItemKind: (name: string) => {
      const next = itemKinds().find((each) => each.name === name)?.key
      if (next !== undefined) changeKind(next)
    },
    counts,
    /** 금액 칸의 이름. 하나를 사는 자리에 `단가` 라고 적으면 여러 개 중 한 개 값이라는 뜻이 되어 거짓이다 */
    amountLabel: counts ? '단가' : '구매 비용',
    typedText,
    setTypedText,
    quantity: quantityField,
    /** 관세 줄이 서는가. 관세가 있는 종류에만 선다 */
    showsTariff: kindHasTariff(itemKind),
    hasTariff,
    setHasTariff,
    memo,
    setMemo,
    /** 보관 체크를 누를 수 있는가 */
    canStore: storeOwner !== null,
    stored,
    toggleStore: () => setStore((current) => !current),
    amount,
    canSave,
    draft,
  }
}
