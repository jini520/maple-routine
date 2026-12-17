'use client'

import type { WeeklyItemLine } from '@maple-routine/core/features/boss-profit/profit-view'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoShort } from '@maple-routine/core/lib/boss/boss-profit-delta'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { sortDropsForDisplay, takeTopDropsByPayout } from '@maple-routine/core/lib/drop/drop-order'
import { dropPayoutMeso, dropSplitLabel } from '@maple-routine/core/lib/drop/drop-price'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import type { RefObject } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { AnchoredPopover } from '../molecules/AnchoredPopover'

/** 내역 상자의 값. 합계 줄은 목록이 아니라 결정석 합과 아이템 합으로 만든다 */
export interface ItemRevenueView {
  readonly drops: readonly RecordedDrop[]
  /** 이 층의 결정석 합 */
  readonly crystalMeso: number
  /** `crystalMeso` 안에 든 월간 보스 몫. 0 이면 결정석이 한 줄이다. 따로 받지 않고 빼서 만들어야 두 줄의 합이 합계와 늘 맞는다 */
  readonly monthlyCrystalMeso?: number
  readonly itemMeso: number
  /** 월간 탭 캐릭터 카드의 주차 줄 */
  readonly weeklyLines?: readonly WeeklyItemLine[]
  /** 목록에 실을 건수. 주면 몫이 큰 순 상위 N 건과 나머지 한 줄이고, 안 주면 줄의 드롭 표시와 같은 차례로 전부다 */
  readonly limit?: number
}

function Line({ label, value, ink = 'text-text' }: { readonly label: string; readonly value: string; readonly ink?: string }) {
  return (
    <span className="flex items-center justify-between gap-2">
      <span className="text-11 text-text-muted">{label}</span>
      <span className={`text-xs font-bold tabular-nums ${ink}`}>{value}</span>
    </span>
  )
}

/**
 * 아이템 수입 내역. 보스 줄 · 주차 줄 · 총 수입 요약의 `자세히` 가 같은 상자를 연다. 앱의 `ItemRevenuePopover` 와 같다.
 *
 * 기록 한 건이 한 줄이다. 가격이 기록 단위 실판매가라 같은 아이템도 건마다 판 값이 다를 수 있다. 값을 매긴 기록만 싣는다. 미입력을 0 으로
 * 그리면 적지 않은 사실이 판 값처럼 읽힌다. 어느 보스에서 나왔는지는 말하지 않는다. 알고 싶은 것은 무엇을 얼마에 팔았나다.
 *
 * @example {rect === null ? null : <ItemRevenuePopover anchor={ref} anchorRect={rect} view={view} onClose={close} />}
 */
export function ItemRevenuePopover({
  anchor,
  anchorRect,
  view,
  align = 'end',
  onClose,
}: {
  readonly anchor: RefObject<HTMLElement | null>
  readonly anchorRect: DOMRect
  readonly view: ItemRevenueView
  readonly align?: 'center' | 'start' | 'end'
  readonly onClose: () => void
}) {
  const top =
    view.limit === undefined
      ? { shown: sortDropsForDisplay(view.drops.filter((drop) => drop.priceState === 'entered')), restCount: 0, restMeso: 0 }
      : takeTopDropsByPayout(view.drops, view.limit)
  const monthly = view.monthlyCrystalMeso ?? 0
  const crystalLines =
    monthly > 0
      ? [
          { label: '주간 결정석', meso: view.crystalMeso - monthly },
          { label: '월간 결정석', meso: monthly },
        ]
      : [{ label: '결정석', meso: view.crystalMeso }]
  return (
    <AnchoredPopover anchor={anchor} anchorRect={anchorRect} align={align} label="아이템 수입" onClose={onClose} className="flex w-[248px] flex-col gap-[5px] rounded-[16px] p-2.5">
      {top.shown.length === 0 ? (
        <p className="py-[5px] text-center text-xs text-text-subtle">가격을 입력한 아이템이 없어요</p>
      ) : (
        <ul className="flex max-h-[260px] flex-col gap-1.5 overflow-y-auto px-0.5">
          {top.shown.map((drop, index) => {
            const icon = dropItemIconOf(drop.itemKey)
            const split = dropSplitLabel(drop)
            return (
              <li key={`${drop.itemKey ?? drop.itemName}|${drop.ringLevel ?? ''}|${index}`} className="flex items-center gap-2">
                {icon === null ? (
                  <span className="size-5 shrink-0 rounded bg-hover" />
                ) : (
                  <img src={imageSrc(icon)} alt="" className="size-5 shrink-0 object-contain" />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xs font-bold text-text">
                    {dropItemNameOf(drop.itemKey, drop.itemName)}
                    {drop.ringLevel === undefined ? '' : ` ${drop.ringLevel}레벨`}
                  </span>
                  {/* 나눠 가졌을 때만 그 분배를 말한다. 혼자 다 가졌으면 나눈 것이 없다 */}
                  {split === null ? null : (
                    <span className="text-11 text-text-muted tabular-nums">
                      {formatMesoShort(drop.priceMeso ?? 0)} {split.endsWith('인') ? '÷' : '중'} {split}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs font-bold text-text tabular-nums">{formatMesoShort(dropPayoutMeso(drop))}</span>
              </li>
            )
          })}
          {top.restCount > 0 ? (
            <li className="flex items-center justify-between">
              <span className="text-11 text-text-muted">외 {top.restCount}건</span>
              <span className="text-xs font-bold text-text tabular-nums">{formatMesoShort(top.restMeso)}</span>
            </li>
          ) : null}
        </ul>
      )}
      {view.weeklyLines !== undefined && view.weeklyLines.length > 0 ? (
        <div className="flex flex-col gap-[3px] rounded-[10px] bg-field px-2 py-1.5">
          <span className="text-11 font-bold text-text-muted">주차별</span>
          {view.weeklyLines.map((line) => (
            <Line key={line.periodKey} label={line.label} value={`${line.meso.toLocaleString()} 메소`} />
          ))}
        </div>
      ) : null}
      {/* 묶음은 선이 아니라 `field` 칸이 가른다. 합계는 칸 밖 굵은 줄이다 */}
      <div className="flex flex-col gap-[3px] rounded-[10px] bg-field px-2 py-1.5">
        {crystalLines.map((line) => (
          <Line key={line.label} label={line.label} value={line.meso.toLocaleString()} />
        ))}
        <Line label="아이템" value={view.itemMeso.toLocaleString()} ink="text-accent-ink" />
      </div>
      <span className="flex items-center justify-between px-2">
        <span className="text-xs font-bold text-text">합계</span>
        <span className="text-xs font-bold text-text tabular-nums">{(view.crystalMeso + view.itemMeso).toLocaleString()}</span>
      </span>
    </AnchoredPopover>
  )
}
