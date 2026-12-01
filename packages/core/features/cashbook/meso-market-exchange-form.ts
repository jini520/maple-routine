/**
 * 메소마켓 환전 수수료 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 메소를 다른 월드로 옮길 때 든 메소를 메이플 ID 에 적는다. 판매만 적고 구매는 나중에 고쳐 열어 더할 수 있다. 금액이 0 보다 작으면
 * 수익이라 저장하는 쪽이 `기타` 수입으로 적는다. 메소마켓은 1억 단위로만 거래해서 판매 · 구매 메소는 억 수로 든다.
 */
import { useState } from 'react'

import { spendCategoryNameOf } from '../../lib/cashbook/categories'
import { mesoMarketExchangeMeso } from '../../lib/cashbook/meso-market-exchange'
import { mesoMarketFeeOf } from '../../lib/cashbook/spend-catalog'
import { mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { SpendRecord } from '../../storage/spend'
import type { SpendDraft } from './records'

/** 1억. 판매 · 구매 칸이 드는 억 수의 한 칸이다 */
export const MESO_PER_HUNDRED_MILLION = 100_000_000

/** 메소를 억 수 글자로. 비었거나 1억이 안 되면 빈 칸이다 */
function hundredMillionTextOf(meso: number | null | undefined): string {
  return meso == null || meso < MESO_PER_HUNDRED_MILLION ? '' : String(Math.floor(meso / MESO_PER_HUNDRED_MILLION))
}

/**
 * 메소마켓 환전 수수료 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param lastPointRate 마지막으로 쓴 메소마켓 시세. 본 월드 시세의 기본값이다
 * @example const form = useMesoMarketExchangeForm(props.editing, { dateKey, lastPointRate })
 */
export function useMesoMarketExchangeForm(editing: SpendRecord | undefined, options: { readonly dateKey: string; readonly lastPointRate: number | null }) {
  const exchange = editing?.exchange
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId ?? null)
  /** 판 억 수 */
  const [soldText, setSoldText] = useState(hundredMillionTextOf(exchange?.soldMeso))
  const [sellRateText, setSellRateText] = useState(() => (exchange?.sellPointPer100mMeso ?? options.lastPointRate)?.toString() ?? '')
  /** 산 억 수 */
  const [boughtText, setBoughtText] = useState(hundredMillionTextOf(exchange?.boughtMeso))
  const [buyRateText, setBuyRateText] = useState(exchange?.buyPointPer100mMeso == null ? '' : String(exchange.buyPointPer100mMeso))

  const sold = mesoValueOf(soldText)
  const bought = mesoValueOf(boughtText)
  const sellRate = mesoValueOf(sellRateText)
  const buyRate = mesoValueOf(buyRateText)
  // 적힌 요율을 지킨다. 새 기록은 지금 규칙의 요율이다.
  const feePercent = mesoMarketFeeOf(exchange?.mesoMarketFeePercent) ?? 0
  /** 구매를 적었는가. 그때만 구매 월드 시세가 있어야 한다 */
  const buying = bought > 0
  const meso = mesoMarketExchangeMeso({
    soldMeso: sold * MESO_PER_HUNDRED_MILLION,
    sellRate,
    boughtMeso: buying ? bought * MESO_PER_HUNDRED_MILLION : null,
    buyRate: buying ? buyRate : null,
    feePercent,
  })
  const canSave = accountId !== null && sold > 0 && sellRate > 0 && (!buying || buyRate > 0)
  const draft: SpendDraft | null =
    accountId === null
      ? null
      : {
          ocid: null,
          accountId,
          spentOn: options.dateKey,
          category: 'etc',
          item: spendCategoryNameOf('meso_market_exchange'),
          itemKey: null,
          formItemKeys: null,
          itemKind: null,
          levelFrom: null,
          levelTo: null,
          quantity: 1,
          mesoAmount: Math.abs(meso),
          tariffMeso: null,
          pointAmount: null,
          pointPer100mMeso: null,
          cashAmount: null,
          hexa: null,
          exchange: {
            soldMeso: sold * MESO_PER_HUNDRED_MILLION,
            sellPointPer100mMeso: sellRate,
            boughtMeso: buying ? bought * MESO_PER_HUNDRED_MILLION : null,
            buyPointPer100mMeso: buying ? buyRate : null,
            mesoMarketFeePercent: feePercent,
          },
        }

  return {
    accountId,
    setAccountId,
    soldText,
    setSoldText,
    sellRateText,
    setSellRateText,
    sellRateValid: sellRate > 0,
    boughtText,
    setBoughtText,
    buyRateText,
    setBuyRateText,
    buying,
    buyRateValid: !buying || buyRate > 0,
    /** 큰 숫자 위의 작은 글자. 0 보다 작으면 수익이라 수입으로 적힌다 */
    recordKind: meso < 0 ? ('수입' as const) : ('지출' as const),
    /** 큰 숫자. 금액의 크기라 늘 양수다 */
    figure: Math.abs(meso),
    canSave,
    draft,
  }
}
