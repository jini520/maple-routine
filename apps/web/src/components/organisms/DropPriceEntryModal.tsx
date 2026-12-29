'use client'

import { SINGLE_DROP_LABELS, dropPriceCardRequest } from '@maple-routine/core/features/boss-profit/drop-price-card'
import { excludeDropPriceOf, loadDropPriceEntry, saveDropPriceOf, type DropPriceEntry } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import { CircleQuestionMark } from 'lucide-react'
import { useEffect, useId, useState } from 'react'

import { IconButton } from '../atoms/IconButton'
import { Spinner } from '../atoms/Spinner'
import { FaqModal } from './FaqModal'
import { ModalFrame } from './ModalFrame'
import { PriceEntryStep } from './PriceEntryStep'

/**
 * 드롭 한 건의 `아이템 가격 입력` 창. 거래 내역의 `거래로 이동` 이 가계부에서 연다. 가계부는 드롭 줄을 고치지 않고, 드롭 가격은 보스 수입의
 * 가격 입력 창과 같은 가격 단계에서 고치기 때문이다. 연쇄가 없어 확인 · 기록 안함을 누르면 쓰고, 서버가 받은 뒤에 닫힌다. 받지 않으면 닫지
 * 않는다. 닫으면 고친 값을 잃는다. 기다리는 동안은 창을 닫지 못한다.
 *
 * @example <DropPriceEntryModal drop={arrival.drop} characterName={arrival.characterName} onClose={() => setPriceDrop(null)} />
 */
export function DropPriceEntryModal({
  drop,
  characterName,
  onClose,
}: {
  readonly drop: BossDropRecord
  readonly characterName: string
  readonly onClose: () => void
}) {
  const titleId = useId()
  const faq = useFaqSheet('drop-price')
  const [faqOpen, setFaqOpen] = useState(false)
  const gradeContext = useMvpGradeContext()
  const [target, setTarget] = useState<DropPriceEntry | null>(null)
  /** 저장이 서버 답을 기다리는 중 */
  const [saving, setSaving] = useState(false)
  const close = saving ? () => undefined : onClose

  useEffect(() => {
    let live = true
    loadDropPriceEntry(drop).then(
      (entry) => {
        if (live) setTarget(entry)
      },
      () => {
        if (!live) return
        useToastStore.getState().showError('드롭 기록을 불러오지 못했습니다')
        onClose()
      },
    )
    return () => {
      live = false
    }
    // 받은 드롭이 바뀔 때만 읽는다. `onClose` 는 그릴 때마다 새로 만들어진다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drop])

  /** 다른 기기 때문에 거절되면 저장이 문구를 띄웠으니 닫는다. 다시 눌러도 같은 답이기 때문이다 */
  async function write(run: () => Promise<void>): Promise<void> {
    setSaving(true)
    try {
      await run()
      onClose()
    } catch (error) {
      if (isSaveRejected(error)) onClose()
      else useToastStore.getState().showError('가격을 저장하지 못했습니다')
    } finally {
      setSaving(false)
    }
  }

  const request =
    target === null
      ? null
      : dropPriceCardRequest({
          target,
          characterName,
          edit: undefined,
          gradeContext,
          labels: SINGLE_DROP_LABELS,
          onExclude: () => write(() => excludeDropPriceOf(drop)),
          onConfirm: (next, share, fees) => {
            // 빈 칸이나 0 이면 쓰지 않고 닫는다. 0메소는 매긴 것이 아니다.
            if (next === '' || mesoValueOf(next) === 0) {
              onClose()
              return
            }
            return write(() => saveDropPriceOf(drop, mesoValueOf(next), share ?? target.defaultShare, fees))
          },
        })

  return (
    <>
      <ModalFrame width={480} labelledBy={titleId} onClose={close} className="h-[558px] gap-4 rounded-[28px] p-[22px]">
        <div className="flex items-center gap-[5px]">
          <h2 id={titleId} className="truncate text-lg font-bold text-text">
            아이템 가격 입력
          </h2>
          {faq === null ? null : (
            <button type="button" aria-label="자주 묻는 질문" onClick={() => setFaqOpen(true)} className="shrink-0 text-text-muted opacity-70 hover:opacity-100">
              <CircleQuestionMark size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          <span className="flex-1" />
          <IconButton label="닫기" icon="x" disabled={saving} onClick={close} />
        </div>
        {request === null ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <Spinner size={24} />
            <p className="text-xs text-text-muted">불러오고 있어요</p>
          </div>
        ) : (
          <PriceEntryStep request={request} />
        )}
      </ModalFrame>
      {faqOpen && faq !== null ? <FaqModal faq={faq} onClose={() => setFaqOpen(false)} /> : null}
    </>
  )
}
