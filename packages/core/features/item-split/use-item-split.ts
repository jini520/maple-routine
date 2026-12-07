/**
 * 판매 분배금 계산기의 입력 상태와 정산 금액. 앱 화면과 웹 페이지가 같은 훅을 써서 같은 입력에서 같은 금액을 낸다.
 *
 * 계산은 전부 `lib/cashbook/item-split` 이 진다. 여기에는 어떤 입력이 그 인자로 가는가만 있다.
 */
import { useState } from 'react'

import { sharesFromPercentText, acceptSharePercentText } from '../../lib/boss/party-shares'
import { acceptSalePriceText, MAX_SALE_PRICE_MESO, transferPerMember, type FeePercent } from '../../lib/cashbook/item-split'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import { mesoTextOfUnit, unitTextOf } from '../../lib/meso-input/meso-unit'
import { copyText, systemAnnouncesCopy } from '../../native/clipboard'
import type { MesoUnit } from '../../types/meso-unit'
import { mesoUnitOf, rememberMesoUnit } from '../input-card/meso-unit'
import { useToastStore } from '../toast/store'

/** 수수료 세그먼트의 칸 */
export const FEE_PERCENTS = [3, 5] as const satisfies readonly FeePercent[]

/** 분배 방식. `기본` 은 파티원 수로 균등, `비율` 은 내 몫 % 다 */
export const SPLIT_MODES = ['기본', '비율'] as const
export type SplitMode = (typeof SPLIT_MODES)[number]

/**
 * 처음 서 있는 파티원 수. 정원(6)이 아니라 나눌 수 있는 가장 작은 파티다. 스테퍼가 올리기만 하면 되고, 1 로 내려가면 결과가 사라져
 * 보낼 곳이 없다를 곧바로 만난다.
 */
const DEFAULT_PARTY_SIZE = 2
/** 처음 수수료. 모든 파티원이 실버등급 이상이고 모든 거래를 경매장으로 하는 경우다 */
const DEFAULT_FEE_PERCENT: FeePercent = 3
/** `비율` 을 고르면 놓이는 내 몫. 50% 는 2명이 똑같이 나눌 때와 같다 */
const START_PERCENT_TEXT = '50'

export interface ItemSplit {
  readonly unit: MesoUnit
  /** 값은 그대로 두고 칸의 글자만 그 단위로 다시 적는다. 고른 단위는 기억한다 */
  readonly selectUnit: (unit: MesoUnit) => void
  /** 판매가 칸이 든 글자. **고른 단위의 글자**다(`99.9`). 화면에는 `shownUnitText` 로 쉼표를 넣어 보인다 */
  readonly saleText: string
  readonly typeSale: (text: string) => void
  /** 단위 칩. 메소를 더하고 상한에서 멈춘다 */
  readonly addSale: (meso: number) => void
  readonly clearSale: () => void
  readonly salePriceMeso: number
  readonly mode: SplitMode
  /** 분배 방식을 고른다. 비율은 늘 50% 에서 시작한다. 아무것도 약속하지 않은 상태다 */
  readonly selectMode: (mode: SplitMode) => void
  /** `기본` 일 때의 파티원 수. `비율` 에서도 들고 있어 돌아오면 그대로다 */
  readonly partySize: number
  readonly setPartySize: (size: number) => void
  /** `분배 비율` 칸의 글자. `33.` 처럼 치는 중인 글자도 칸에는 남아야 해서 비율과 따로 든다 */
  readonly percentText: string
  readonly typePercent: (text: string) => void
  readonly saleFeePercent: FeePercent
  readonly setSaleFeePercent: (percent: FeePercent) => void
  readonly splitFeePercent: FeePercent
  readonly setSplitFeePercent: (percent: FeePercent) => void
  /** 파티원 한 명에게 보낼 금액. 혼자면 `null` 이다 */
  readonly transfer: number | null
}

/**
 * 판매 분배금 계산기의 상태 훅. 결과는 저장하지 않아서 화면을 다시 열면 처음 값이다.
 *
 * @example const split = useItemSplit()
 */
export function useItemSplit(): ItemSplit {
  const [unit, setUnit] = useState<MesoUnit>(() => mesoUnitOf('itemSplit'))
  const [saleText, setSaleText] = useState('')
  const salePriceMeso = mesoValueOf(mesoTextOfUnit(saleText, unit))
  const [partySize, setPartySize] = useState(DEFAULT_PARTY_SIZE)
  // `비율` 을 골라야 선다. `기본` 이면 파티원 수로 균등이다.
  const [shares, setShares] = useState<{ myShare: number; sharesTotal: number } | null>(null)
  const [percentText, setPercentText] = useState(START_PERCENT_TEXT)
  const [saleFeePercent, setSaleFeePercent] = useState<FeePercent>(DEFAULT_FEE_PERCENT)
  const [splitFeePercent, setSplitFeePercent] = useState<FeePercent>(DEFAULT_FEE_PERCENT)

  return {
    unit,
    selectUnit: (next) => {
      setSaleText(unitTextOf(mesoTextOfUnit(saleText, unit), next))
      setUnit(next)
      rememberMesoUnit('itemSplit', next)
    },
    saleText,
    typeSale: (text) => setSaleText(acceptSalePriceText(saleText, text, unit)),
    addSale: (meso) => setSaleText(unitTextOf(mesoTextOf(Math.min(salePriceMeso + meso, MAX_SALE_PRICE_MESO)), unit)),
    clearSale: () => setSaleText(''),
    salePriceMeso,
    mode: shares === null ? '기본' : '비율',
    selectMode: (mode) => {
      setPercentText(START_PERCENT_TEXT)
      setShares(mode === '기본' ? null : sharesFromPercentText(START_PERCENT_TEXT))
    },
    partySize,
    setPartySize,
    percentText,
    typePercent: (next) => {
      const text = acceptSharePercentText(percentText, next)
      setPercentText(text)
      const parsed = sharesFromPercentText(text)
      if (parsed !== null) setShares(parsed)
    },
    saleFeePercent,
    setSaleFeePercent,
    splitFeePercent,
    setSplitFeePercent,
    transfer: transferPerMember({
      salePriceMeso,
      partySize,
      saleFeePercent,
      splitFeePercent,
      myShare: shares?.myShare ?? null,
      sharesTotal: shares?.sharesTotal ?? null,
    }),
  }
}

/**
 * 정산 금액을 쉼표 없는 숫자로 클립보드에 넣는 함수. 다른 앱의 숫자 칸에 붙일 값이라 쉼표 · 단위를 넣지 않는다.
 *
 * 성공 토스트는 OS 가 스스로 복사를 알리는 기기에서 건너뛴다. 실패하면 OS 알림이 없으므로 어느 기기에서나 알린다.
 *
 * @example onPress={() => void copyTransfer(transfer)}
 */
export async function copyTransfer(transfer: number): Promise<void> {
  try {
    await copyText(String(transfer))
  } catch {
    useToastStore.getState().showError('정산 금액을 복사하지 못했습니다')
    return
  }
  if (!systemAnnouncesCopy()) useToastStore.getState().showSuccess('정산 금액을 복사했어요')
}
