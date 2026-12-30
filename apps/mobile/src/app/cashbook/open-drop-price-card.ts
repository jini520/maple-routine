/**
 * 드롭 한 건의 가격 입력 카드. 거래 내역의 `거래로 이동` 이 가계부에서 연다. 가계부는 드롭 줄을 고치지 않고, 드롭 가격은
 * 아이템 가격 입력 화면 · 인벤토리가 여는 같은 카드에서 고치기 때문이다. 카드는 서버가 저장을 받은 뒤에 닫힌다.
 */
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { excludeDropPriceOf, loadDropPriceEntry, saveDropPriceOf } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { closeInputCard, openInputCard } from '@maple-routine/core/features/input-card/store'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import type { LoadedFeeContext } from '@maple-routine/core/features/mvp-grade/fee-context'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import { SINGLE_DROP_LABELS, dropPriceCardRequest } from '@maple-routine/core/features/boss-profit/drop-price-card'

export async function openDropPriceCardOf(input: {
  drop: BossDropRecord
  characterName: string
  gradeContext: LoadedFeeContext | null
  onError: (message: string) => void
}): Promise<void> {
  const { drop, onError } = input
  const target = await loadDropPriceEntry(drop).catch(() => null)
  if (target === null) {
    onError('드롭 기록을 불러오지 못했습니다')
    return
  }
  /** 서버가 받지 않으면 알리고 다시 던진다. 카드는 던진 것을 받아 친 값을 든 채 남는다. 다른 기기 때문에 거절된 저장은 저장이 문구를 띄웠다 */
  async function write(save: () => Promise<void>): Promise<void> {
    try {
      await save()
    } catch (error) {
      if (!isSaveRejected(error)) onError('가격을 저장하지 못했습니다')
      throw error
    }
  }
  openInputCard(
    dropPriceCardRequest({
      target,
      characterName: input.characterName,
      edit: undefined,
      gradeContext: input.gradeContext,
      labels: SINGLE_DROP_LABELS,
      onExclude: async () => {
        await write(() => excludeDropPriceOf(drop))
        closeInputCard()
      },
      onConfirm: (next, share, fees) => {
        // 빈 칸이나 0 이면 쓰지 않는다. 0메소는 매긴 것이 아니다.
        if (next === '' || mesoValueOf(next) === 0) return
        return write(() => saveDropPriceOf(drop, mesoValueOf(next), share ?? target.defaultShare, fees))
      },
    }),
  )
}
