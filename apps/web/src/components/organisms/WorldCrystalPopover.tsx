'use client'

import type { CrystalBreakdown } from '@maple-routine/core/features/boss-profit/profit-view'
import type { CrystalLimitLine, WorldCrystalSummary } from '@maple-routine/core/features/boss-profit/character-groups'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { appImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { WEEKLY_CRYSTAL_SALE_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import type { RefObject } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { AnchoredPopover } from '../molecules/AnchoredPopover'

/** 결정석 그림. 주간 · 월간 결정석의 수가 무엇의 수인지 말한다. 그림이 없으면 자리만 둔다 */
export function CrystalIcon({ kind, className }: { readonly kind: 'weekly' | 'monthly'; readonly className: string }) {
  const icon = appImage(kind === 'weekly' ? 'boss_crystal_weekly' : 'boss_crystal_monthly')
  return icon === null ? <span aria-hidden="true" className={`shrink-0 ${className}`} /> : <img src={imageSrc(icon)} alt="" className={`shrink-0 object-contain ${className}`} />
}

/** 한도 줄의 `판 수/90` */
function LimitFigure({ line }: { readonly line: CrystalLimitLine }) {
  return (
    <span className="ml-auto flex items-center gap-0.5">
      <CrystalIcon kind="weekly" className="h-4 w-3.5" />
      <span className="text-xs font-bold text-text tabular-nums">
        {line.cleared}
        <span className="text-11 font-normal text-text-muted">/{WEEKLY_CRYSTAL_SALE_LIMIT}</span>
      </span>
    </span>
  )
}

/** 월드 한 줄. 주간 탭은 주간 · 월간 결정석 둘, 월간 탭은 월간 하나다. `limit` 이면 주간 수 뒤에 `/90` 을 붙인다 */
function WorldLine({
  summary,
  owner,
  monthlyOnly,
  limit,
}: {
  readonly summary: WorldCrystalSummary
  readonly owner: string
  readonly monthlyOnly: boolean
  readonly limit: boolean
}) {
  const label = monthlyOnly
    ? `${owner}${summary.world} 월간 결정석 ${summary.monthlyCleared}개`
    : `${owner}${summary.world} 주간 결정석 ${limit ? `${summary.cleared} / ${WEEKLY_CRYSTAL_SALE_LIMIT}` : `${summary.cleared}개`}, 월간 결정석 ${summary.monthlyCleared}개`
  return (
    <li aria-label={label} className="flex items-center gap-1.5">
      <WorldEmblem worldKey={summary.worldKey} height={14} width={14} />
      <span className="mr-3 min-w-0 flex-1 truncate text-xs text-text-muted">{summary.world}</span>
      {monthlyOnly ? null : (
        <span className="flex items-center gap-0.5">
          <CrystalIcon kind="weekly" className="h-4 w-3.5" />
          <span className="text-xs font-bold text-text tabular-nums">
            {summary.cleared}
            {limit ? <span className="text-11 font-normal text-text-muted">/{WEEKLY_CRYSTAL_SALE_LIMIT}</span> : null}
          </span>
        </span>
      )}
      <span className="ml-2 flex items-center gap-0.5">
        <CrystalIcon kind="monthly" className="h-4 w-3.5" />
        <span className="text-xs font-bold text-text tabular-nums">{summary.monthlyCleared}</span>
      </span>
    </li>
  )
}

/**
 * 월드별 결정석 판매 현황. 월드가 둘 이상일 때 총 수입 요약의 결정석 칩이 연다. 앱의 `CrystalSummaryChip` 펼침과 같은 묶음이다.
 *
 * 한도를 메이플 ID 마다 세는 주(2026-11-19 부터)는 한도 줄마다 `판 수/90` 을 적고 그 아래에 월드를 둔다. 줄이 하나뿐이면 그 수를 제목
 * 줄 오른쪽으로 올린다. 그 전 주와 월간 탭은 월드마다 한 칸이다. 메이플 ID 가 둘 이상이면 묶음 위에 이름을 적는다.
 *
 * @example {rect === null ? null : <WorldCrystalPopover breakdown={breakdown} monthlyOnly={false} anchor={ref} anchorRect={rect} onClose={close} />}
 */
export function WorldCrystalPopover({
  breakdown,
  monthlyOnly,
  anchor,
  anchorRect,
  onClose,
}: {
  readonly breakdown: CrystalBreakdown
  readonly monthlyOnly: boolean
  readonly anchor: RefObject<HTMLElement | null>
  readonly anchorRect: DOMRect
  readonly onClose: () => void
}) {
  const nameOf = useMapleIdNameOf()
  const { sections, namesMapleIds, lineSections, titleLine } = breakdown
  const nameFor = (accountId: string | null): string | null => (namesMapleIds && accountId !== null ? nameOf(accountId) : null)
  return (
    <AnchoredPopover anchor={anchor} anchorRect={anchorRect} align="end" label="월드별 결정석 판매 현황" onClose={onClose} className="flex w-[232px] flex-col gap-2 rounded-[16px] p-3">
      <p className="flex items-center gap-2">
        <span className="text-11 font-bold text-text-muted">{namesMapleIds ? '메이플 ID · 월드별 판매 현황' : '월드별 판매 현황'}</span>
        {titleLine === null ? null : <LimitFigure line={titleLine} />}
      </p>
      {lineSections !== null ? (
        lineSections.map((section) => {
          const name = nameFor(section.accountId)
          const owner = name === null ? '' : `${name} `
          // 메이플 ID 의 한도 줄이 하나면 그 수를 이름 줄에 올린다. 칸마다 다시 적으면 같은 수가 두 번 선다.
          const nameLine = name !== null && section.lines.length === 1 ? section.lines[0] : null
          const headless = section.lines.length === 1 && (nameLine !== null || titleLine !== null)
          return (
            <section key={section.accountId ?? ''} className="flex flex-col gap-1">
              {name === null ? null : (
                <p className="flex items-center gap-2 px-0.5">
                  <span className="text-11 font-bold text-text">{name}</span>
                  {nameLine === null ? null : <LimitFigure line={nameLine} />}
                </p>
              )}
              {section.lines.map((line) => (
                <div key={line.key} className="flex flex-col gap-1 rounded-[10px] bg-field p-2">
                  {headless ? null : (
                    <p className="flex items-center gap-2">
                      <span className="truncate text-xs font-bold text-text">{line.name}</span>
                      <LimitFigure line={line} />
                    </p>
                  )}
                  <ul className="flex flex-col gap-1">
                    {line.worlds.map((summary) => (
                      <WorldLine key={summary.worldKey} summary={summary} owner={owner} monthlyOnly={false} limit={false} />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )
        })
      ) : (
        sections.map((section) => {
          const name = nameFor(section.accountId)
          return (
            <section key={section.accountId ?? ''} className="flex flex-col gap-1">
              {name === null ? null : <p className="px-0.5 text-11 font-bold text-text">{name}</p>}
              <ul className="flex flex-col gap-1 rounded-[10px] bg-field p-2">
                {section.worlds.map((summary) => (
                  <WorldLine key={summary.worldKey} summary={summary} owner={name === null ? '' : `${name} `} monthlyOnly={monthlyOnly} limit={!monthlyOnly} />
                ))}
              </ul>
            </section>
          )
        })
      )}
    </AnchoredPopover>
  )
}
