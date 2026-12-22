'use client'

import type { CrystalLimitView, CrystalMapleIdView } from '@maple-routine/core/features/today/view-model'
import Link from 'next/link'

import { useFrame } from '../../frame/use-frame'
import { CrystalRing } from '../molecules/CrystalRing'
import { MapleIdBlock } from '../molecules/MapleIdBlock'
import { PageButtons } from '../molecules/PageButtons'
import { PageDots } from '../molecules/PageDots'
import { WidgetPanel } from '../molecules/WidgetPanel'

function Remaining({ line }: { readonly line: CrystalLimitView }) {
  return (
    <span className="text-xs whitespace-nowrap">
      <span className="font-bold text-text">{Math.max(0, line.limit - line.cleared)}</span>
      <span className="text-text-muted">개 남음</span>
    </span>
  )
}

/** 한도 줄이 하나인 칸. 링(60) 하나와 줄 이름 · 남은 수를 가운데에 둔다 */
function SingleLine({ line }: { readonly line: CrystalLimitView }) {
  return (
    <span className="flex items-center justify-center gap-[13px]">
      <CrystalRing size={60} cleared={line.cleared} limit={line.limit} />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-bold whitespace-nowrap text-text">{line.name}</span>
        <Remaining line={line} />
      </span>
    </span>
  )
}

/** 한도 줄이 둘 이상인 칸. 칸을 줄 수만큼 나눠 작은 링(46)을 나란히 둔다 */
function SplitLines({ lines }: { readonly lines: readonly CrystalLimitView[] }) {
  return (
    <span className="flex w-full flex-wrap gap-1.5">
      {lines.map((line) => (
        <span key={line.key} className="flex min-w-0 flex-1 items-center justify-center gap-2">
          <CrystalRing size={46} cleared={line.cleared} limit={line.limit} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-bold text-text">{line.name}</span>
            <Remaining line={line} />
          </span>
        </span>
      ))}
    </span>
  )
}

/**
 * 결정석 판매. 메이플 ID 마다 칸 하나에 이번 주 한도 줄의 링을 둔다. 칸을 누르면 보스 수입으로 간다. 쪽은 공유 컨텐츠와 함께 넘기므로
 * 부르는 쪽이 쥔다. 월드를 아는 추적 캐릭터가 없으면 `집계할 기록이 없습니다` 다. 중간 폭은 판이 한 줄을 다 써서 메이플 ID 칸을 세 열에
 * 나란히 놓는다. 위아래로 쌓으면 판 오른쪽이 빈다.
 *
 * @example <CrystalSalesWidget mapleIds={pageItems(view.crystalLimits, page, 3)} page={page} pageCount={pageCount} onPage={setPage} />
 */
export function CrystalSalesWidget({
  mapleIds,
  page,
  pageCount,
  onPage,
  className = '',
}: {
  /** 이 쪽에 놓을 메이플 ID */
  readonly mapleIds: readonly CrystalMapleIdView[]
  readonly page: number
  readonly pageCount: number
  readonly onPage: (page: number) => void
  readonly className?: string
}) {
  const row = useFrame() === 'mid'
  return (
    <WidgetPanel title="결정석 판매" gap={13} className={className} trailing={<PageButtons page={page} pageCount={pageCount} onPage={onPage} />}>
      {mapleIds.length === 0 ? <p className="text-xs text-text-muted">집계할 기록이 없습니다</p> : null}
      <div className={row ? 'grid grid-cols-3 gap-4' : 'contents'}>
        {mapleIds.map((mapleId) => (
          <MapleIdBlock key={mapleId.accountId ?? 'all'} name={mapleId.name}>
            <Link
              href="/profit"
              aria-label={`${mapleId.name === '' ? '' : `${mapleId.name} `}결정석 판매 보스 수입에서 보기`}
              className={`flex h-[93px] min-w-0 flex-1 items-center justify-center rounded-[14px] bg-field py-2.5 hover:bg-hover ${
                mapleId.lines.length === 1 ? 'px-3.5' : 'px-2'
              }`}
            >
              {mapleId.lines.length === 1 ? <SingleLine line={mapleId.lines[0]} /> : <SplitLines lines={mapleId.lines} />}
            </Link>
          </MapleIdBlock>
        ))}
      </div>
      {/* 한 쪽뿐이면 점이 없다. 빈 칸을 남기면 칸 사이 간격이 한 번 더 붙어 판이 길어진다 */}
      <PageDots className="mt-auto" count={pageCount} current={page} />
    </WidgetPanel>
  )
}
