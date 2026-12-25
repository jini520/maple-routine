'use client'

import { tradeDetailOf } from '@maple-routine/core/features/trade-history/detail'
import { tradeDateLabel, type TradeRow } from '@maple-routine/core/features/trade-history/rows'
import { useId } from 'react'

import { AmountFigure } from '../molecules/AmountFigure'
import { DatedModalHead } from '../molecules/DatedModalHead'
import { DateSelect } from '../molecules/DateSelect'
import { ItemBlock } from '../molecules/ItemBlock'
import { FieldCard, FieldRow, MemoField } from './CashbookFields'
import { ModalFrame } from './ModalFrame'

/**
 * 거래 내역의 상세 창. 앱의 `TradeDetailSheet` 를 480 창에 옮긴 것이다. 읽기 전용이라 고치기 · 지우기가 없고, 바닥의 `거래로 이동` 이 그
 * 기록을 가계부에서 연다. 날짜는 바꿀 수 없어 화살표 없는 알약이다.
 *
 * 칸 이름 · 값은 그 기록을 적은 폼의 금액 칸과 같고 core `tradeDetailOf` 가 낸다. 메모는 가계부 창의 메모 칸과 같은 모양이다. 메모가 없으면
 * 칸을 두지 않는다. `메모 추가` 는 적는 동작이라 읽기 전용 창에 맞지 않는다.
 *
 * @example <TradeDetailModal row={opened} todayDateKey={today} onGoToTrade={() => goToTrade(opened)} onClose={() => setOpened(null)} />
 */
export function TradeDetailModal({
  row,
  todayDateKey,
  onGoToTrade,
  onClose,
}: {
  readonly row: TradeRow
  readonly todayDateKey: string
  readonly onGoToTrade: () => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  const detail = tradeDetailOf(row)
  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="gap-[19px] rounded-[28px] p-[22px]">
      <DatedModalHead
        titleId={titleId}
        title={detail.title}
        date={<DateSelect readOnly dateKey={row.dateKey} label="거래한 날" text={tradeDateLabel(row.dateKey, todayDateKey, true)} />}
        onClose={onClose}
        className=""
      />
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
        <FieldCard>
          <ItemBlock icon={row.icon} name={row.name} right={row.quantity ?? undefined} ownerLabel="캐릭터" owner={row.ownerName} />
          {detail.cells.map((cell) => (
            <FieldRow key={cell.label} label={cell.label}>
              <span className="text-right text-sm font-bold text-text tabular-nums">{cell.value}</span>
              {cell.unit === null ? null : <span className="shrink-0 text-xs text-text-muted">{cell.unit}</span>}
            </FieldRow>
          ))}
        </FieldCard>
        <AmountFigure value={detail.amount.value} unit={detail.amount.unit} />
        {row.memo === null ? null : <MemoField readOnly value={row.memo} />}
      </div>
      <div className="shrink-0 pt-3">
        <button
          type="button"
          onClick={onGoToTrade}
          className="flex h-[52px] w-full items-center justify-center rounded-[26px] bg-accent text-base font-bold text-on-accent hover:brightness-105"
        >
          거래로 이동
        </button>
      </div>
    </ModalFrame>
  )
}
