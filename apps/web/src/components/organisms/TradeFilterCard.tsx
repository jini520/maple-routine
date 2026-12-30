'use client'

import { tradeDateLabel } from '@maple-routine/core/features/trade-history/rows'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { DateSelect } from '../molecules/DateSelect'
import { SearchField } from '../molecules/SearchField'
import { CalendarPopover } from './CalendarPopover'
import { FieldCard, ROW_CLASS, RowLabel, SelectRow, type SelectRowOption } from './CashbookFields'

/**
 * 기간 칸의 날짜 알약 하나. 누르면 그 알약 아래에 그 날짜를 고르는 달력이 열린다. 알약 글자는 요일 없이 `8월 26일` 이다. 앱의 기간 칸과 같다.
 */
function PeriodDate({
  dateKey,
  todayDateKey,
  min,
  max,
  label,
  onChange,
}: {
  readonly dateKey: string
  readonly todayDateKey: string
  readonly min: string
  readonly max: string
  readonly label: string
  readonly onChange: (dateKey: string) => void
}) {
  const { ref, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  return (
    <>
      <DateSelect ref={ref} dateKey={dateKey} label={label} text={tradeDateLabel(dateKey, todayDateKey, false)} expanded={rect !== null} onClick={toggle} />
      {rect === null ? null : (
        <CalendarPopover
          anchor={ref}
          anchorRect={rect}
          selected={dateKey}
          min={min}
          max={max}
          onConfirm={(next) => {
            onChange(next)
            close()
          }}
          onClose={close}
        />
      )}
    </>
  )
}

/**
 * 필터의 자리. 목록 왼쪽의 카드(`side`), 목록 위의 한 판(`top`), 목록 위에 쌓은 카드(`stack`)다. 자리는 본문(`TradeHistoryBody`)이 폭으로
 * 정한다.
 */
export type TradeFilterPlace = 'side' | 'top' | 'stack'

/**
 * 거래 내역의 필터. 앱과 같은 기간 · 캐릭터 · 아이템 검색 칸이다. 판매 · 구매는 제목 줄의 세그먼트다. 카드는 세 칸을 쌓고, 목록 위의 한 판은
 * 한 줄에 놓되 들지 않으면 검색이 아래 줄로 내려간다.
 *
 * 시작일은 고를 수 있는 첫날부터 끝일까지, 끝일은 시작일부터 오늘까지다. 두 끝이 엇갈리면 빈 목록이 사실처럼 선다.
 *
 * @example <TradeFilterCard place="side" from={filter.from} to={filter.to} todayDateKey={today} floorDateKey={floor} … />
 */
export function TradeFilterCard({
  place,
  from,
  to,
  todayDateKey,
  floorDateKey,
  onChangeFrom,
  onChangeTo,
  ownerOptions,
  owner,
  onSelectOwner,
  query,
  onChangeQuery,
}: {
  readonly place: TradeFilterPlace
  readonly from: string
  readonly to: string
  readonly todayDateKey: string
  /** 고를 수 있는 첫날. 가계부가 여는 범위와 같다 */
  readonly floorDateKey: string
  readonly onChangeFrom: (dateKey: string) => void
  readonly onChangeTo: (dateKey: string) => void
  /** 캐릭터 칸의 보기. 맨 앞이 `전체` 다. 그것을 고르면 굵지 않은 글자로 선다 */
  readonly ownerOptions: readonly SelectRowOption[]
  readonly owner: string
  readonly onSelectOwner: (value: string) => void
  readonly query: string
  readonly onChangeQuery: (query: string) => void
}) {
  const period = (
    <div className={`${ROW_CLASS} min-h-11 py-2`}>
      <RowLabel label="기간" />
      {/* 중간 폭의 왼쪽 카드는 두 날짜가 한 줄에 들지 않아 끝일이 아래로 내려간다 */}
      <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 mid:flex-wrap">
        <PeriodDate dateKey={from} todayDateKey={todayDateKey} min={floorDateKey} max={to} label="시작일" onChange={onChangeFrom} />
        <span aria-hidden="true" className="text-xs text-text-muted">
          ~
        </span>
        <PeriodDate dateKey={to} todayDateKey={todayDateKey} min={from} max={todayDateKey} label="끝일" onChange={onChangeTo} />
      </span>
    </div>
  )
  const character = (
    <SelectRow
      label="캐릭터"
      placeholder="전체"
      options={ownerOptions}
      selected={owner}
      onSelect={onSelectOwner}
      // `전체` 는 좁히지 않은 상태라 고른 캐릭터처럼 굵게 쓰지 않는다.
      value={owner === ownerOptions[0]?.value ? <span className="truncate text-sm text-text">{ownerOptions[0].label}</span> : undefined}
    />
  )
  const search = <SearchField placeholder="아이템 검색" value={query} onChange={onChangeQuery} />

  if (place === 'top') {
    return (
      <div data-trade-filter={place} className="flex flex-wrap gap-1 rounded-[14px] bg-panel p-1.5">
        <div className="shrink-0">{period}</div>
        <div className="min-w-[200px] flex-1">{character}</div>
        <div className="min-w-[200px] flex-1">{search}</div>
      </div>
    )
  }
  return (
    <div data-trade-filter={place}>
      <FieldCard>
        {period}
        {character}
        {search}
      </FieldCard>
    </div>
  )
}
