/**
 * 펼친 강화 장비 칸의 보정 폼 상태와 저장. 앱 시트와 웹 창이 같은 상태와 함수를 쓴다.
 *
 * 기댓값 칸은 빈 칸과 0 을 가른다. 빈 칸은 아직 안 친 것이라 저장할 수 없고, 0 은 그 장비를 가계부에서 뺀 것이다.
 */
import { useState } from 'react'

import { optionalMesoTextOf, optionalMesoValueOf } from '../../lib/meso-input/meso-pad'
import { saveEnhancementCorrection } from '../../storage/enhancement-totals'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { useToastStore } from '../toast/store'
import type { EnhancedItem } from './records'

/** 저장이 실패했을 때의 토스트. 가계부 기록을 고치다 실패한 것과 같은 문구다 */
const SAVE_FAILED = '기록을 고치지 못했습니다'

/**
 * 보정 폼의 값. 보정한 칸을 다시 열면 보정한 금액(0 포함)으로 시작한다.
 *
 * @example const form = useEnhancementCorrectionForm(item)
 */
export function useEnhancementCorrectionForm(item: EnhancedItem): {
  typedText: string
  setTypedText: (next: string) => void
  canSave: boolean
  /** 큰 숫자. 기록될 지출이다 */
  figureMeso: number
  /** 이미 보정한 칸인가. 바닥이 `수정` · `삭제` 다 */
  editing: boolean
  /** 저장할 값. 빈 칸이면 `null` */
  correctedCostMeso: number | null
} {
  const [typedText, setTypedText] = useState(item.corrected ? optionalMesoTextOf(item.costMeso) : '')
  const correctedCostMeso = optionalMesoValueOf(typedText)
  return {
    typedText,
    setTypedText,
    canSave: correctedCostMeso !== null,
    figureMeso: correctedCostMeso ?? 0,
    editing: item.corrected,
    correctedCostMeso,
  }
}

/**
 * 장비 칸의 보정을 적거나 지운다. 실패하면 토스트를 띄우고 다시 던진다. 시트는 던지면 열린 채 남는다. 다른 기기 때문에 거절된
 * 저장은 저장이 거절 문구를 띄워 여기서는 띄우지 않는다.
 *
 * @param correctedCostMeso 0 이상의 정수. `null` 이면 보정을 지워 앱이 매긴 금액으로 되돌린다
 */
export async function saveEnhancedItemCorrection(item: EnhancedItem, correctedCostMeso: number | null): Promise<void> {
  try {
    await runManualSave(SAVE_ROUTES.cashbookEnhancementCorrection, (session) =>
      saveEnhancementCorrection(item.totalId, correctedCostMeso, new Date(), session),
    )
  } catch (error) {
    if (!isSaveRejected(error)) useToastStore.getState().showError(SAVE_FAILED)
    throw error
  }
}
