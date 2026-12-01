import { tradeOwnerLineOf, type TradeRow, type TradeSection, type TradeSide } from '@maple-routine/core/features/trade-history/rows'
import { ChevronRight, ShoppingCart, StickyNote } from 'lucide-react'

import { imageSrc } from '../../lib/image-ref'
import { ProfitIcon } from '../atoms/icons'

const SIDE_LABELS: Record<TradeSide, string> = { sale: '판매', purchase: '구매' }

/** 줄 전체를 읽는 이름. 메모는 본문 대신 있는지만 말한다. 줄마다 메모를 다 읽으면 목록을 훑을 수 없다 */
function rowLabelOf(row: TradeRow): string {
  const quantity = row.quantity === null ? '' : ` ${row.quantity}`
  const memo = row.memo === null ? '' : ' 메모 있음'
  return `${SIDE_LABELS[row.side]} ${row.name}${quantity} ${tradeOwnerLineOf(row)} ${row.amountText}${memo}`
}

/**
 * 목록의 한 줄. 앱 거래 내역의 줄과 같은 칸 차례다. 판매 · 구매 글자가 맨 왼쪽, 그림은 이름 바로 앞, 경로 · 캐릭터와 금액은 둘째 줄, 메모는
 * 그 아래 칸이다. 그림이 없는 기록(지출 목록 항목)은 판매 · 구매 색의 원에 동전 · 카트를 둔다.
 */
function TradeRowCard({ row, onOpen }: { readonly row: TradeRow; readonly onOpen: () => void }) {
  const sale = row.side === 'sale'
  const ink = sale ? 'text-rise' : 'text-fall'
  const Fallback = sale ? ProfitIcon : ShoppingCart
  return (
    <button
      type="button"
      aria-label={rowLabelOf(row)}
      onClick={onOpen}
      className="flex w-full items-start gap-2.5 rounded-[14px] bg-panel py-3 pr-2.5 pl-3 text-left hover:bg-hover"
    >
      {/* 윗줄 높이(그림 24)의 가운데에 글자를 맞춘다 */}
      <span className={`shrink-0 pt-[3px] text-xs font-bold ${ink}`}>{SIDE_LABELS[row.side]}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex h-6 items-center gap-1.5">
          {row.icon === null ? (
            <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center rounded-full ${sale ? 'bg-rise-soft' : 'bg-fall-soft'} ${ink}`}>
              <Fallback size={14} strokeWidth={2} />
            </span>
          ) : (
            <img src={imageSrc(row.icon)} alt="" className="size-6 shrink-0 object-contain" />
          )}
          {/* 이름이 길면 이름만 줄고 개수는 남는다. 개수가 잘리면 같은 아이템의 기록끼리 가를 수 없다 */}
          <span className="truncate text-sm font-bold text-text">{row.name}</span>
          {row.quantity === null ? null : <span className="shrink-0 text-sm font-bold text-text tabular-nums">{row.quantity}</span>}
        </span>
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs text-text-muted">{tradeOwnerLineOf(row)}</span>
          <span className={`shrink-0 text-sm font-bold tabular-nums ${ink}`}>{row.amountText}</span>
        </span>
        {row.memo === null ? null : (
          <span className="flex pt-2">
            <span className="flex min-w-0 flex-1 items-start gap-2 rounded-[10px] bg-field px-2.5 py-2">
              <StickyNote size={11} strokeWidth={2} aria-hidden="true" className="mt-[3px] shrink-0 text-text-muted" />
              <span className="min-w-0 flex-1 text-xs break-words whitespace-pre-wrap text-text">{row.memo}</span>
            </span>
          </span>
        )}
      </span>
      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="mt-1 shrink-0 text-text-subtle" />
    </button>
  )
}

/**
 * 날짜 제목 아래에 그날 줄을 모은 목록. 날짜는 최신이 위이고, 같은 날은 나중에 적은 기록이 위다. 차례는 core `tradeSectionsOf` 가 정한다.
 *
 * @example <TradeRows sections={sections} onOpenRow={setOpened} />
 */
export function TradeRows({ sections, onOpenRow }: { readonly sections: readonly TradeSection[]; readonly onOpenRow: (row: TradeRow) => void }) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.dateKey} className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-bold text-text">{section.title}</h2>
          <div className="flex flex-col gap-1.5">
            {section.rows.map((row) => (
              <TradeRowCard key={row.key} row={row} onOpen={() => onOpenRow(row)} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
