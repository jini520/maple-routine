/**
 * 주간 보스 수입 이전 폼의 상태. 앱의 시트와 웹의 창이 같은 값 · 같은 저장 칸을 쓰도록 한 자리에 둔다.
 *
 * 다른 계정 캐릭터의 메소를 경매장으로 옮길 때 빠진 수수료를 보내는 캐릭터의 `기타` 지출로 적는다. 수수료율은 메소를 받는 캐릭터의
 * MVP 등급이다. 금액은 사용자가 치고, `이번주 보스 수입 옮기기` 체크는 그 주 결정석 몫을 채울 뿐이다.
 */
import { useEffect, useState } from 'react'

import { transferFeeMeso } from '../../lib/cashbook/boss-income-transfer'
import { spendCategoryNameOf } from '../../lib/cashbook/categories'
import type { FeePercent } from '../../lib/cashbook/item-split'
import { mesoTextOf, mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { LastBossIncomeTransfers } from '../../storage/last-boss-income-transfers'
import type { SpendRecord } from '../../storage/spend'
import type { SpendDraft, SpendSheetState } from './records'
import { useToastStore } from '../toast/store'
import { useSaleFeeChoice } from './sale-fee-choice'

/**
 * 한 캐릭터의 그 주 결정석 몫을 읽는 콜백.
 *
 * @param onWait 그 주의 기록을 서버에서 받아야 할 때만 받기 전에 부른다
 */
export type LoadWeekCrystal = (ocid: string, dateKey: string, onWait: () => void) => Promise<number>

/**
 * 주간 보스 수입 이전 폼의 값 · 바꾸는 손잡이 · 저장할 기록.
 *
 * @param loadWeekCrystalMeso 한 캐릭터의 그 주 결정석 몫을 읽는 콜백. 체크가 켜진 동안 보내는 캐릭터나 날짜가 바뀌면 다시 부른다.
 *   렌더마다 새 함수를 넘기면 효과가 렌더마다 다시 돈다
 * @example const form = useBossIncomeTransferForm(props.editing, { dateKey, characters, lastBossIncomeTransfers, loadWeekCrystalMeso })
 */
export function useBossIncomeTransferForm<Character extends { readonly ocid: string }>(
  editing: SpendRecord | undefined,
  options: {
    readonly dateKey: string
    readonly characters: readonly Character[]
    /** 보내는 캐릭터마다 마지막 수입 이전. 새 기록이 보내는 캐릭터를 고르면 그 몫을 세운다 */
    readonly lastBossIncomeTransfers: LastBossIncomeTransfers
    readonly loadWeekCrystalMeso?: LoadWeekCrystal
  },
) {
  const transfer = editing?.transfer
  const [sender, setSender] = useState<string | null>(editing?.ocid ?? null)
  const [receiver, setReceiver] = useState<string | null>(transfer?.receiverOcid ?? null)
  const [amountText, setAmountText] = useState(transfer === undefined ? '' : mesoTextOf(transfer.transferMeso))
  /** 금액 칸이 그 주 결정석 몫인가. 금액을 손으로 고치면 꺼진다. 고쳐 열면 저장한 금액이 서므로 꺼져 있다 */
  const [fillsWeek, setFillsWeek] = useState(false)
  const fee = useSaleFeeChoice(
    transfer === undefined ? undefined : { saleFeeAuto: transfer.feeAuto, saleFeePercent: transfer.feePercent as FeePercent },
    receiver,
    options.dateKey,
  )
  const { loadWeekCrystalMeso, dateKey } = options

  /**
   * 보내는 캐릭터 고르기. 새 기록은 받는 캐릭터 · 수수료 · 체크가 그 캐릭터의 마지막 입력으로 서고, 기억이 없으면 처음 상태다.
   * 빈 칸에서 처음 고른 캐릭터의 기억이 없으면 먼저 고른 값을 그대로 둔다.
   *
   * 켜져 있던 체크가 꺼지면 금액도 비운다. 그 금액은 앞 캐릭터의 결정석 몫이라 남기면 다른 캐릭터의 금액으로 저장된다.
   */
  function selectSender(next: string | null): void {
    setSender(next)
    if (editing !== undefined) {
      if (next === receiver) setReceiver(null)
      return
    }
    if (next === sender) return
    const remembered = next === null ? undefined : options.lastBossIncomeTransfers[next]
    if (remembered === undefined && sender === null) return
    const known =
      remembered !== undefined &&
      remembered.receiverOcid !== next &&
      options.characters.some((character) => character.ocid === remembered.receiverOcid)
    setReceiver(known ? remembered.receiverOcid : null)
    fee.restore(remembered?.feeAuto ?? true, remembered?.feePercent ?? null)
    const nextFillsWeek = remembered?.fillsWeek ?? false
    if (fillsWeek && !nextFillsWeek) setAmountText('')
    setFillsWeek(nextFillsWeek)
  }

  // 체크가 켜져 있는 동안 보내는 캐릭터나 날짜를 바꾸면 그 주 결정석 몫을 다시 채운다.
  useEffect(() => {
    if (!fillsWeek || sender === null || loadWeekCrystalMeso === undefined) return
    let alive = true
    // 서버에서 받는 동안과 받지 못했을 때는 비운다. 앞 주의 금액이 남으면 그 금액이 저장된다.
    const clear = () => {
      if (alive) setAmountText('')
    }
    loadWeekCrystalMeso(sender, dateKey, clear).then(
      (meso) => {
        if (alive) setAmountText(mesoTextOf(meso))
      },
      () => {
        clear()
        if (alive) useToastStore.getState().showError('기록을 불러오지 못했습니다')
      },
    )
    return () => {
      alive = false
    }
  }, [fillsWeek, sender, dateKey, loadWeekCrystalMeso])

  const transferMeso = mesoValueOf(amountText)
  const percent = fee.percent ?? 0
  const feeMeso = transferFeeMeso(transferMeso, percent)
  const canSave = sender !== null && receiver !== null && transferMeso > 0 && fee.ready
  const draft: SpendDraft | null =
    sender === null || receiver === null
      ? null
      : {
          ocid: sender,
          spentOn: options.dateKey,
          category: 'etc',
          item: spendCategoryNameOf('boss_income_transfer'),
          itemKey: null,
          formItemKeys: null,
          itemKind: null,
          levelFrom: null,
          levelTo: null,
          quantity: 1,
          mesoAmount: feeMeso,
          tariffMeso: null,
          pointAmount: null,
          pointPer100mMeso: null,
          cashAmount: null,
          hexa: null,
          transfer: { receiverOcid: receiver, transferMeso, feePercent: percent, feeAuto: fee.auto },
        }
  /** 체크는 기록에 저장하지 않는 시트의 상태라 기억에 적도록 저장에 따로 넘긴다 */
  const sheet: SpendSheetState = { transferFillsWeek: fillsWeek }

  return {
    sender,
    selectSender,
    receiver,
    setReceiver,
    /** 받는 캐릭터 보기. 메소를 자기에게 보낼 일은 없어서 보내는 캐릭터를 뺀다 */
    receivers: options.characters.filter((character) => character.ocid !== sender),
    amountText,
    /** 금액을 손으로 친다. 체크가 꺼진다 */
    typeAmount: (next: string) => {
      setAmountText(next)
      setFillsWeek(false)
    },
    fillsWeek,
    toggleFillsWeek: () => setFillsWeek((current) => !current),
    fee,
    feeMeso,
    canSave,
    draft,
    sheet,
  }
}
