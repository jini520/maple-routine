'use client'

import { contentIconOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { splitSharedColumns } from '@maple-routine/core/features/today/shared-columns'
import type { MapleIdOptionView, SharedContentGroupView, SharedContentItemView, SharedMapleIdContentsView } from '@maple-routine/core/features/today/view-model'

import { useFrame } from '../../frame/use-frame'
import { ClearBadge } from '../atoms/ClearBadge'
import { CropImage } from '../atoms/CropImage'
import { DoneShade } from '../atoms/DoneShade'
import { Fraction } from '../atoms/Fraction'
import { MapleIdBlock } from '../molecules/MapleIdBlock'
import { PageButtons } from '../molecules/PageButtons'
import { PageDots } from '../molecules/PageDots'
import { WidgetPanel } from '../molecules/WidgetPanel'
import { WIDGET_SELECT_MIN_WIDTH, WidgetSelect } from '../molecules/WidgetSelect'

const TITLE = '계정 및 메이플 ID 공유 컨텐츠'

/** 칸의 줄을 모두 끝냈는가. 주간 한도로 막힌 줄도 이번 주에는 더 할 수 없어 끝낸 것이다 */
function groupDone(group: SharedContentGroupView): boolean {
  return group.items.length > 0 && group.items.every((item) => item.isComplete || item.isWeeklyLimitClosed)
}

/** 아이콘과 이름의 한 줄. 완료한 줄은 아이콘을 덮고 체크를 놓고, 한도로 막힌 줄은 끝낸 것이 아니라서 아이콘을 흐리기만 한다 */
function ItemRow({ item, portrait }: { readonly item: SharedContentItemView; readonly portrait: boolean }) {
  const icon = contentIconOf(item.contentKey)
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span className={`relative block shrink-0 overflow-hidden ${portrait ? 'rounded-[4px]' : 'rounded-[5px]'} ${item.isWeeklyLimitClosed ? 'opacity-45' : ''}`}>
        <CropImage image={icon.image} crop={icon.crop} size={20} label={item.isComplete ? '완료' : undefined} className="bg-panel" />
        {item.isComplete ? <DoneShade checkSize={11} /> : null}
      </span>
      <span className={`min-w-0 flex-1 truncate text-xs ${item.isComplete || item.isWeeklyLimitClosed ? 'text-text-subtle' : 'text-text'}`}>{item.shortName}</span>
      {item.count === null ? null : <Fraction now={item.count.now} max={item.count.max} />}
    </div>
  )
}

/**
 * 중간 · 좁은 폭의 계열 칸 하나. 이름과 `CLEAR` · 주간 한도가 줄 위의 한 줄이다. 한 줄의 칸은 모두 같은 폭이다. `epicColumns` 가 2 면 에픽 던전의 네 줄을 두 열로 놓아 두 줄인 몬스터파크 칸과 높이를 맞춘다.
 */
function GroupCard({ group, epicColumns }: { readonly group: SharedContentGroupView; readonly epicColumns: 1 | 2 }) {
  const done = groupDone(group)
  const epic = group.category === 'epic_dungeon'
  return (
    <div className={`flex flex-col gap-[5px] rounded-[14px] px-[11px] pt-[11px] pb-3 ${done ? 'bg-success-soft' : 'bg-field'} min-w-0 flex-1`}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-xs font-bold text-text">{group.label}</span>
        {done ? <ClearBadge /> : group.weeklyLimit === null ? null : <Fraction now={group.weeklyLimit.now} max={group.weeklyLimit.max} />}
      </div>
      <div className={epic && epicColumns === 2 ? 'grid grid-cols-2 gap-[5px]' : 'flex flex-col gap-[5px]'}>
        {group.items.map((item) => (
          <ItemRow key={item.contentKey} item={item} portrait={epic} />
        ))}
      </div>
    </div>
  )
}

/**
 * 넓은 폭의 계열 칸 하나. 옆의 결정석 판매와 높이를 맞추려고 이름을 왼쪽에 두어 낮다. `CLEAR` · 주간 한도가 붙고 떨어져도 이름이 움직이지
 * 않도록 이름은 늘 첫 줄, `CLEAR` · 주간 한도는 늘 둘째 줄이다.
 */
function WideGroupCard({ group }: { readonly group: SharedContentGroupView }) {
  const done = groupDone(group)
  const epic = group.category === 'epic_dungeon'
  return (
    <div className={`flex min-w-0 flex-1 gap-2.5 rounded-[14px] px-3 pt-[11px] pb-3 ${done ? 'bg-success-soft' : 'bg-field'}`}>
      <div className="flex w-14 shrink-0 flex-col gap-[5px]">
        <span className="flex h-5 items-center text-xs font-bold whitespace-nowrap text-text">{group.label}</span>
        <span className="flex h-5 items-center">
          {done ? (
            <span className="text-xs font-bold text-success">CLEAR</span>
          ) : group.weeklyLimit === null ? null : (
            <Fraction now={group.weeklyLimit.now} max={group.weeklyLimit.max} />
          )}
        </span>
      </div>
      <div className={`min-w-0 flex-1 gap-y-[5px] ${epic ? 'grid grid-cols-2 gap-x-2' : 'flex flex-col'}`}>
        {group.items.map((item) => (
          <ItemRow key={item.contentKey} item={item} portrait={epic} />
        ))}
      </div>
    </div>
  )
}

/**
 * 계정 및 메이플 ID 공유 컨텐츠. 메이플 ID 마다 이름과 계열 칸(몬스터파크 · 에픽 던전)을 두고, 한 쪽에 셋까지 놓는다. 넘치면 제목 줄의
 * 단추와 아래 점으로 쪽을 넘긴다. 쪽은 결정석 판매와 함께 넘기므로 부르는 쪽이 쥔다.
 *
 * @example <SharedContentWidget mapleIds={pageItems(view.sharedContentsByMapleId, page, 3)} named={total >= 2} page={page} pageCount={pageCount} onPage={setPage} />
 */
export function SharedContentWidget({
  mapleIds,
  named,
  page,
  pageCount,
  onPage,
  className = '',
}: {
  /** 이 쪽에 놓을 메이플 ID */
  readonly mapleIds: readonly SharedMapleIdContentsView[]
  /** 묶음에 메이플 ID 이름을 적는가. 이 쪽의 수가 아니라 전체 수로 정한다 */
  readonly named: boolean
  readonly page: number
  readonly pageCount: number
  readonly onPage: (page: number) => void
  readonly className?: string
}) {
  const wide = useFrame() === 'wide'
  return (
    <WidgetPanel
      title={TITLE}
      gap={13}
      className={className}
      trailing={<PageButtons page={page} pageCount={pageCount} onPage={onPage} />}
    >
      {mapleIds.length === 0 ? null : (
        <div className={`flex flex-col ${wide ? 'gap-2' : 'gap-[13px]'}`}>
          {mapleIds.map((mapleId) => (
            <MapleIdBlock key={mapleId.accountId ?? 'all'} name={named ? mapleId.name : null}>
              {mapleId.groups.map((group) =>
                wide ? <WideGroupCard key={group.category} group={group} /> : <GroupCard key={group.category} group={group} epicColumns={2} />,
              )}
            </MapleIdBlock>
          ))}
        </div>
      )}
      {/* 한 쪽뿐이면 점이 없다. 빈 칸을 남기면 칸 사이 간격이 한 번 더 붙어 판이 길어진다 */}
      <PageDots className="mt-auto" count={pageCount} current={page} />
    </WidgetPanel>
  )
}

/**
 * 좁은 폭의 공유 컨텐츠. 앱 위젯과 같이 고른 메이플 ID 하나의 계열 칸을 두 열로 놓고, 두 열의 줄 수가 가장 고른 지점에서 가른다. 오른쪽이
 * 비면 한 열이다. 고를 메이플 ID 가 둘 이상이면 제목 줄 오른쪽의 드롭다운으로 고른다.
 *
 * @example <PickedSharedContentWidget groups={view.sharedContents} mapleIds={view.sharedMapleIds} selected={view.selectedSharedMapleId} onSelect={select} />
 */
export function PickedSharedContentWidget({
  groups,
  mapleIds,
  selected,
  onSelect,
}: {
  /** 고른 메이플 ID 의 계열 칸 */
  readonly groups: readonly SharedContentGroupView[]
  /** 고를 수 있는 메이플 ID */
  readonly mapleIds: readonly MapleIdOptionView[]
  /** 고른 메이플 ID. 고를 것이 없으면 `null` */
  readonly selected: string | null
  readonly onSelect: (mapleId: string) => void
}) {
  const columns = splitSharedColumns(groups).filter((column) => column.length > 0)
  return (
    <WidgetPanel
      title={TITLE}
      gap={13}
      trailingMinWidth={WIDGET_SELECT_MIN_WIDTH}
      trailing={
        mapleIds.length >= 2 && selected !== null ? (
          <WidgetSelect
            label="공유 컨텐츠를 볼 메이플 ID"
            options={mapleIds.map((one) => ({ value: one.accountId, label: one.name }))}
            selected={selected}
            onSelect={onSelect}
          />
        ) : null
      }
    >
      {columns.length === 0 ? null : (
        <div className="flex gap-1.5">
          {columns.map((column) => (
            <div key={column[0]?.category} className="flex min-w-0 flex-1 flex-col gap-1.5">
              {column.map((group) => (
                <GroupCard key={group.category} group={group} epicColumns={1} />
              ))}
            </div>
          ))}
        </div>
      )}
    </WidgetPanel>
  )
}
