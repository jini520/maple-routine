'use client'

/**
 * 펼친 강화 장비 칸의 보정 창. 앱 시트와 같은 core 폼을 가계부 고치기 창과 같은 480 창에 펼친다. 대리강화로 낸 금액(기댓값)을 치면 그
 * 장비의 지출이 그 금액이 되고, 0 은 가계부에서 뺀 것이다. 날짜는 강화한 날이라 바꿀 수 없다.
 */
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { enhancedItemFactsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { saveEnhancedItemCorrection, useEnhancementCorrectionForm } from '@maple-routine/core/features/cashbook/enhancement-correction'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import type { EnhancedItem } from '@maple-routine/core/features/cashbook/records'
import { enhancedItemIconOf } from '@maple-routine/core/features/cashbook/row-icon'
import { useId, useState } from 'react'

import { AmountFigure } from '../molecules/AmountFigure'
import { DatedModalHead } from '../molecules/DatedModalHead'
import { DateSelect } from '../molecules/DateSelect'
import { imageSrc } from '../../lib/image-ref'
import { AmountRow, FieldCard, FieldRow, ROW_CLASS, SaveFooter } from './CashbookFields'
import { ModalFrame } from './ModalFrame'

/**
 * @example <EnhancementCorrectionModal item={item} dateKey={selectedDateKey} onClose={close} />
 */
export function EnhancementCorrectionModal({
  item,
  dateKey,
  onClose,
}: {
  readonly item: EnhancedItem
  /** 강화한 날 */
  readonly dateKey: string
  readonly onClose: () => void
}) {
  const titleId = useId()
  const form = useEnhancementCorrectionForm(item)
  /** 서버 답을 기다리는 조작. `remove` 는 보정을 지우는 `삭제` */
  const [waiting, setWaiting] = useState<'save' | 'remove' | null>(null)
  const facts = enhancedItemFactsOf(item)
  const icon = enhancedItemIconOf(item)

  // 실패하면 토스트는 저장 함수가 띄우고, 창은 친 값을 든 채 남는다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라 닫는다.
  async function save(correctedCostMeso: number | null): Promise<void> {
    if (waiting !== null) return
    setWaiting(correctedCostMeso === null ? 'remove' : 'save')
    try {
      await saveEnhancedItemCorrection(item, correctedCostMeso)
    } catch (error) {
      if (!isSaveRejected(error)) {
        setWaiting(null)
        return
      }
    }
    onClose()
  }

  /** 서버 답을 기다리는 동안에는 닫지 않는다. 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없고, 늦게 끝난 저장이 그사이 연 창을 닫는다 */
  const close = () => {
    if (waiting === null) onClose()
  }

  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={close} className="overflow-hidden rounded-[28px]">
      <DatedModalHead titleId={titleId} title="강화 비용 보정" date={<DateSelect readOnly dateKey={dateKey} label="강화한 날" />} onClose={close} />
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px]">
        <FieldCard>
          <div className={`${ROW_CLASS} min-h-[49px] py-2`}>
            {icon === null ? null : <img src={imageSrc(icon)} alt="" className="size-6 shrink-0 object-contain" />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-bold text-text">{item.targetItem}</span>
              <span className="flex gap-2 text-11 tabular-nums">
                {facts.stars === null ? null : <span className="text-text-muted">{facts.stars}</span>}
                <span className="text-text-subtle">{facts.count}</span>
              </span>
            </span>
          </div>
          <FieldRow label="API 금액">
            <span className="text-sm font-bold text-text tabular-nums">{item.apiCostMeso.toLocaleString()}</span>
            <span className="shrink-0 text-xs text-text-muted">메소</span>
          </FieldRow>
          <AmountRow label="기댓값" value={form.typedText} onChange={form.setTypedText} unitWord="메소" reading optional chips={MESO_QUICK_ADDS} />
        </FieldCard>
      </div>
      <SaveFooter
        editing={form.editing}
        canSave={form.canSave}
        saving={waiting !== null}
        removing={waiting === 'remove'}
        onSave={() => void save(form.correctedCostMeso)}
        onDelete={form.editing ? () => void save(null) : undefined}
      >
        <AmountFigure value={form.figureMeso} unit="메소" />
      </SaveFooter>
    </ModalFrame>
  )
}
