import { sojaeNoteOf, type HuntTotals } from '@maple-routine/core/features/stats/aggregate'
import { mesoBoostIconOf, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { ReactNode } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { StatsSection } from '../molecules/StatsSection'

const UNIT = 'text-xs font-normal text-text-muted'

/** 설명 줄. 판매 대금이 0 인 항목은 빼고, 사냥 메소는 늘 적는다. 합계만으로는 판매 대금이 섞였는지 모른다 */
function breakdownOf(totals: HuntTotals): string {
  const parts = [`사냥 메소 ${formatMesoCompact(totals.huntMeso)}`]
  if (totals.fragmentSaleMeso !== 0) parts.push(`조각 판매 ${formatMesoCompact(totals.fragmentSaleMeso)}`)
  if (totals.lootSaleMeso !== 0) parts.push(`전리품 판매 ${formatMesoCompact(totals.lootSaleMeso)}`)
  return parts.join(' · ')
}

/** 왼쪽에 그림과 큰 값, 오른쪽 끝에 작은 글자를 두는 `field` 줄. 오른쪽 글자는 0 이면 숨긴다. 그림을 못 찾으면 자리만 지킨다 */
function HuntTile({ icon, value, note, noteHidden }: { readonly icon: ImageAssetRef | null; readonly value: ReactNode; readonly note: string; readonly noteHidden: boolean }) {
  return (
    <div className="flex h-11 items-center justify-between gap-2 rounded-[12px] bg-field px-3.5">
      <span className="flex min-w-0 items-center gap-2">
        {icon === null ? <span className="size-7 shrink-0" /> : <img src={imageSrc(icon)} alt="" className="size-7 shrink-0 object-contain" />}
        <span className="truncate text-base font-bold text-text tabular-nums">{value}</span>
      </span>
      <span className={`shrink-0 text-11 text-text-muted tabular-nums ${noteHidden ? 'invisible' : ''}`}>{note}</span>
    </div>
  )
}

/**
 * 통계 4줄의 사냥 수입 카드. 앱 카드와 같은 차례(합계 → 설명 줄 → 소재 · 조각 줄)다. 기간을 옮겨도 높이가 같다. 0 인 줄은 글자만 숨기고,
 * 기록이 없는 기간도 본문을 보이지 않게 그려 높이를 잡은 채 가운데에 문구를 세운다.
 *
 * @example <StatsHuntCard totals={huntTotalsBetween(days, ranges.current, moves)} />
 */
export function StatsHuntCard({ totals }: { readonly totals: HuntTotals }) {
  return (
    <StatsSection title="사냥 수입">
      <div className="relative flex flex-col gap-3">
        <div aria-hidden={!totals.recorded || undefined} className={`flex flex-col gap-3 ${totals.recorded ? '' : 'invisible'}`}>
          <div className="flex flex-col gap-0.5">
            <p className="text-lg font-bold text-rise tabular-nums">
              {formatMesoCompact(totals.totalMeso)}
              <span className={UNIT}> 메소</span>
            </p>
            <p className="text-11 text-text-muted tabular-nums">{breakdownOf(totals)}</p>
          </div>
          <div className="flex flex-col gap-2">
            <HuntTile
              icon={mesoBoostIconOf('potion')}
              // 큰 값과 단위 사이를 큰 글자의 띄어쓰기만큼 뗀다. 작은 글자의 띄어쓰기는 좁아 붙어 보인다.
              value={
                <>
                  {`${totals.sojae.toLocaleString()} `}
                  <span className={UNIT}>소재</span>
                </>
              }
              note={sojaeNoteOf(totals)}
              noteHidden={totals.manualCount === 0 && totals.handsHours === 0}
            />
            <HuntTile
              icon={solErdaFragmentIcon()}
              // 앞말과 큰 값 사이도 같다. 단위 `개` 는 붙인다.
              value={
                <>
                  <span className={UNIT}>조각</span>
                  {` ${totals.fragments.toLocaleString()}`}
                  <span className={UNIT}>개</span>
                </>
              }
              note={`보유 조각 ${totals.heldFragments.toLocaleString()}개`}
              noteHidden={totals.heldFragments === 0}
            />
          </div>
        </div>
        {totals.recorded ? null : (
          <p className="absolute inset-0 flex items-center justify-center text-xs text-text-muted">이 기간에 사냥 기록이 없어요</p>
        )}
      </div>
    </StatsSection>
  )
}
