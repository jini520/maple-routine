'use client'

/**
 * 펼친 강화 장비 칸의 보정 창. 앱 시트와 같은 core 폼을 가계부 고치기 창과 같은 480 창에 펼친다. 대리강화로 낸 금액(기댓값)을 치면 그
 * 장비의 지출이 그 금액이 되고, 0 은 가계부에서 뺀 것이다. 날짜는 강화한 날이라 바꿀 수 없다.
 */
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { enhancedItemFactsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { saveEnhancedItemCorrection, useEnhancementCorrectionForm } from '@maple-routine/core/features/cashbook/enhancement-correction'
import type { EnhancedItem } from '@maple-routine/core/features/cashbook/records'
import { enhancedItemIconOf } from '@maple-routine/core/features/cashbook/row-icon'
import { useId, useState } from 'react'

import { IconButton } from '../atoms/IconButton'
import { AmountFigure } from '../molecules/AmountFigure'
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
  const [saving, setSaving] = useState(false)
  const facts = enhancedItemFactsOf(item)
  const icon = enhancedItemIconOf(item)

  // 실패하면 토스트는 저장 함수가 띄우고, 창은 친 값을 든 채 남는다.
  async function save(correctedCostMeso: number | null): Promise<void> {
    if (saving) return
    setSaving(true)
    try {
      await saveEnhancedItemCorrection(item, correctedCostMeso)
    } catch {
      setSaving(false)
      return
    }
    onClose()
  }

  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="overflow-hidden rounded-[28px]">
      <div className="flex shrink-0 items-center gap-2.5 px-[22px] pt-[22px] pb-[19px]">
        <h2 id={titleId} className="truncate text-lg font-bold text-text">
          강화 비용 보정
        </h2>
        <DateSelect readOnly dateKey={dateKey} label="강화한 날" />
        <span className="flex-1" />
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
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
        saving={saving}
        onSave={() => void save(form.correctedCostMeso)}
        onDelete={form.editing ? () => void save(null) : undefined}
      >
        <AmountFigure value={form.figureMeso} unit="메소" />
      </SaveFooter>
    </ModalFrame>
  )
}
