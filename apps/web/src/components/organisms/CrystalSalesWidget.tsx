'use client'

import { crystalCellRows, crystalMidRows } from '@maple-routine/core/features/today/crystal-cells'
import type { CrystalLimitView, CrystalMapleIdView } from '@maple-routine/core/features/today/view-model'
import Link from 'next/link'

import type { FrameKind } from '../../frame/frame-boot'
import { useFrame } from '../../frame/use-frame'
import { CrystalRing } from '../molecules/CrystalRing'
import { PageButtons } from '../molecules/PageButtons'
import { PageDots } from '../molecules/PageDots'
import { WidgetPanel } from '../molecules/WidgetPanel'

/** 링과 그 오른쪽의 줄 이름 · `N개 남음`. 줄 이름은 같은 메이플 ID 에 한도 줄이 둘 이상일 때만 적는다 */
function RingLine({ line, named }: { readonly line: CrystalLimitView; readonly named: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <CrystalRing cleared={line.cleared} limit={line.limit} />
      <span className="flex min-w-0 flex-col gap-0.5">
        {named ? <span className="truncate text-xs font-semibold text-text">{line.name}</span> : null}
        <span className="text-11 whitespace-nowrap text-text-muted">
          <span className="font-bold text-text tabular-nums">{Math.max(0, line.limit - line.cleared)}</span>개 남음
        </span>
      </span>
    </span>
  )
}

/** 메이플 ID 하나의 칸. 누르면 보스 수입으로 간다 */
function MapleIdCell({ mapleId, named }: { readonly mapleId: CrystalMapleIdView; readonly named: boolean }) {
  return (
    <Link
      href="/profit"
      aria-label={`${mapleId.name === '' ? '' : `${mapleId.name} `}결정석 판매 보스 수입에서 보기`}
      className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-[14px] bg-field px-3 pt-2.5 pb-3 hover:bg-hover"
    >
      {named ? <span className="truncate text-xs font-bold text-text">{mapleId.name}</span> : null}
      <span className="flex grow items-center gap-3">
        {mapleId.lines.map((line) => (
          <RingLine key={line.key} line={line} named={mapleId.lines.length >= 2} />
        ))}
      </span>
    </Link>
  )
}

/**
 * 폭 구간마다의 줄. 넓은 폭은 옆의 공유 컨텐츠와 줄을 맞추려고 메이플 ID 마다 한 줄이고, 중간 폭은 앱 태블릿 세로, 좁은 폭은 앱 폰의 줄이다.
 * `columns` 보다 칸이 적은 줄은 빈 칸으로 채운다
 */
function rowsOf(frame: FrameKind, mapleIds: readonly CrystalMapleIdView[]): { readonly columns: number; readonly rows: CrystalMapleIdView[][] } {
  if (frame === 'mid') return crystalMidRows(mapleIds)
  return { columns: 1, rows: frame === 'phone' ? crystalCellRows(mapleIds) : mapleIds.map((mapleId) => [mapleId]) }
}

/**
 * 결정석 판매. 메이플 ID 마다 칸 하나에 이번 주 한도 줄의 링을 앱 위젯과 같은 모양으로 둔다. 쪽은 공유 컨텐츠와 함께 넘기므로 부르는 쪽이
 * 쥔다. 월드를 아는 추적 캐릭터가 없으면 `집계할 기록이 없습니다` 다.
 *
 * @example <CrystalSalesWidget mapleIds={pageItems(view.crystalLimits, page, 3)} named={total >= 2} page={page} pageCount={pageCount} onPage={setPage} />
 */
export function CrystalSalesWidget({
  mapleIds,
  named,
  page,
  pageCount,
  onPage,
  className = '',
}: {
  /** 이 쪽에 놓을 메이플 ID */
  readonly mapleIds: readonly CrystalMapleIdView[]
  /** 칸에 메이플 ID 이름을 적는가. 이 쪽의 수가 아니라 전체 수로 정한다 */
  readonly named: boolean
  readonly page: number
  readonly pageCount: number
  readonly onPage: (page: number) => void
  readonly className?: string
}) {
  const { columns, rows } = rowsOf(useFrame(), mapleIds)
  return (
    <WidgetPanel title="결정석 판매" gap={13} className={className} trailing={<PageButtons page={page} pageCount={pageCount} onPage={onPage} />}>
      {mapleIds.length === 0 ? (
        <p className="text-xs text-text-muted">집계할 기록이 없습니다</p>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <div key={row[0].accountId ?? 'all'} className="flex gap-2">
              {row.map((mapleId) => (
                <MapleIdCell key={mapleId.accountId ?? 'all'} mapleId={mapleId} named={named} />
              ))}
              {Array.from({ length: Math.max(0, columns - row.length) }, (_, index) => (
                <div key={index} aria-hidden="true" className="flex-1" />
              ))}
            </div>
          ))}
        </div>
      )}
      {/* 한 쪽뿐이면 점이 없다. 빈 칸을 남기면 칸 사이 간격이 한 번 더 붙어 판이 길어진다 */}
      <PageDots className="mt-auto" count={pageCount} current={page} />
    </WidgetPanel>
  )
}
