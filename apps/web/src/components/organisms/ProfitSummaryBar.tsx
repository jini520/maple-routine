'use client'

import type { CrystalBreakdown, PeriodSummaryFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { appImage } from '@maple-routine/core/lib/assets/asset-lookup'
import type { BossCycle } from '@maple-routine/core/types'
import { ChevronDown } from 'lucide-react'

import { imageSrc } from '../../lib/image-ref'
import { tutorialAnchor } from '../../lib/tutorial-anchor'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { ValuableDropMark } from '../molecules/ValuableDropMark'
import { ItemRevenuePopover } from './ItemRevenuePopover'
import { CrystalIcon, WorldCrystalPopover } from './WorldCrystalPopover'

/** 요약의 아이템 목록에 싣는 건수. 넘치면 나머지 한 줄로 접는다 */
const SUMMARY_ITEM_LIMIT = 10

/** 결정석 수. 월드가 없으면 칩을 세우지 않는다 */
export interface CrystalCountView {
  readonly weekly: number
  readonly monthly: number
  /** 월드가 둘 이상이면 월드별 현황. 하나면 칩이 그림이다 */
  readonly breakdown: CrystalBreakdown | null
}

function CrystalCell({ kind, label, count }: { readonly kind: 'weekly' | 'monthly'; readonly label: string; readonly count: number }) {
  return (
    <span className="flex h-[30px] items-center gap-1.5 rounded-[12px] bg-field px-2.5">
      <CrystalIcon kind={kind} className="h-[19px] w-4" />
      <span className="text-xs whitespace-nowrap text-text-muted">{label}</span>
      {/* `개` 는 숫자에 붙여 쓴다 */}
      <span className="text-xs font-bold whitespace-nowrap text-text tabular-nums">{count}개</span>
    </span>
  )
}

/** 결정석 칩. 월드가 둘 이상이면 한 버튼이 월드별 현황을 연다. 월간 탭은 월간 결정석 하나다 */
function CrystalChips({ tab, crystals }: { readonly tab: BossCycle; readonly crystals: CrystalCountView }) {
  const { ref: crystalRef, rect: crystalRect, toggle: toggleCrystal, close: closeCrystal } = usePopoverAnchor<HTMLButtonElement>()
  const monthlyOnly = tab === 'monthly'
  const cells = (
    <>
      {monthlyOnly ? null : <CrystalCell kind="weekly" label="주간 결정석" count={crystals.weekly} />}
      <CrystalCell kind="monthly" label={monthlyOnly ? '월간 결정석' : '월간'} count={crystals.monthly} />
    </>
  )
  const label = monthlyOnly ? `월간 결정석 ${crystals.monthly}개` : `주간 결정석 판매 ${crystals.weekly}개, 월간 결정석 ${crystals.monthly}개`
  if (crystals.breakdown === null) {
    return (
      <span role="img" aria-label={label} className="flex items-center gap-1.5">
        {cells}
      </span>
    )
  }
  return (
    <>
      <button
        ref={crystalRef}
        type="button"
        aria-label={`${label}, 월드별 보기`}
        aria-expanded={crystalRect !== null}
        onClick={toggleCrystal}
        className="flex items-center gap-1.5 rounded-[12px] hover:brightness-[0.97]"
      >
        {cells}
      </button>
      {crystalRect === null ? null : (
        <WorldCrystalPopover breakdown={crystals.breakdown} monthlyOnly={monthlyOnly} anchor={crystalRef} anchorRect={crystalRect} onClose={closeCrystal} />
      )}
    </>
  )
}

/**
 * 총 수입 요약. 왼쪽은 기간의 총 수입과 고가 드롭 표시, 오른쪽은 결정석 칩과 `자세히` 다. 앱의 총 수익 헤드라인과 같은 값(core
 * `periodSummaryFacts`)이다. `자세히` 는 아이템 상위 10 건과 결정석 · 아이템 나눔을 연다.
 *
 * @example <ProfitSummaryBar tab="weekly" periodName="이번 주" summary={summary} crystals={crystals} />
 */
export function ProfitSummaryBar({
  tab,
  periodName,
  summary,
  crystals,
}: {
  readonly tab: BossCycle
  /** 기간 이름(`이번 주` · `11월 3주차`). 라벨이 `이번 주 총 수입` 이 된다 */
  readonly periodName: string
  readonly summary: PeriodSummaryFacts
  /** 월드를 아는 캐릭터가 없으면 `null` 이고 칩이 서지 않는다 */
  readonly crystals: CrystalCountView | null
}) {
  const { ref: detailsRef, rect: detailsRect, toggle: toggleDetails, close: closeDetails } = usePopoverAnchor<HTMLButtonElement>()
  const pouch = appImage('meso_pouch')
  return (
    <section aria-label="총 수입" className="flex items-center gap-[19px] rounded-[24px] bg-panel px-[19px] py-4 mid:flex-wrap mid:gap-y-3 phone:flex-col phone:items-stretch phone:gap-2.5 phone:px-4">
      <div {...tutorialAnchor('boss-profit-total')} className="flex min-w-0 flex-col gap-[5px] phone:@container">
        <p className="flex h-5 items-center gap-1.5 phone:justify-between">
          <span className="text-xs font-bold text-text-muted">{periodName} 총 수입</span>
          {summary.valuableDrops.length > 0 ? <ValuableDropMark drops={summary.valuableDrops} label="이 기간 고가 드롭" /> : null}
        </p>
        <p className="flex items-center gap-2">
          {/* 폭 320 에서는 그림을 빼야 천억 단위 금액이 카드 안에 든다 */}
          {pouch === null ? null : <img src={imageSrc(pouch)} alt="" className="h-[31px] w-8 shrink-0 object-contain @max-[272px]:hidden" />}
          <span className="flex items-baseline gap-[3px] whitespace-nowrap">
            <span className="text-2xl font-bold text-accent-ink tabular-nums">{summary.totalMeso.toLocaleString()}</span>
            <span className="text-xs text-text-muted">메소</span>
          </span>
        </p>
      </div>
      <span className="min-w-0 flex-1 phone:hidden" />
      <div className="flex shrink-0 items-center gap-1.5 phone:flex-wrap">
        {crystals === null ? null : <CrystalChips tab={tab} crystals={crystals} />}
        <button
          ref={detailsRef}
          type="button"
          aria-expanded={detailsRect !== null}
          onClick={toggleDetails}
          className="flex h-[30px] items-center gap-0.5 rounded-[12px] bg-field px-2.5 text-xs font-bold text-text-muted hover:bg-hover phone:ml-auto"
        >
          자세히
          <ChevronDown size={14} strokeWidth={2} aria-hidden="true" className={detailsRect === null ? '' : 'rotate-180'} />
        </button>
        {detailsRect === null ? null : (
          <ItemRevenuePopover
            anchor={detailsRef}
            anchorRect={detailsRect}
            view={{
              drops: summary.revenueDrops,
              crystalMeso: summary.crystalMeso,
              monthlyCrystalMeso: summary.monthlyCrystalMeso,
              itemMeso: summary.itemMeso,
              limit: SUMMARY_ITEM_LIMIT,
            }}
            onClose={closeDetails}
          />
        )}
      </div>
    </section>
  )
}
