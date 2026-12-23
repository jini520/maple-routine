'use client'

import { contentIconOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { splitSharedColumns } from '@maple-routine/core/features/today/shared-columns'
import type { MapleIdOptionView, SharedContentGroupView, SharedContentItemView, SharedMapleIdContentsView } from '@maple-routine/core/features/today/view-model'

import { useFrame } from '../../frame/use-frame'
import { ClearBadge } from '../atoms/ClearBadge'
import { CropImage } from '../atoms/CropImage'
import { Fraction } from '../atoms/Fraction'
import { MapleIdBlock } from '../molecules/MapleIdBlock'
import { PageButtons } from '../molecules/PageButtons'
import { PageDots } from '../molecules/PageDots'
import { WidgetPanel } from '../molecules/WidgetPanel'
import { WIDGET_SELECT_MIN_WIDTH, WidgetSelect } from '../molecules/WidgetSelect'

const TITLE = '계정 및 메이플 ID 공유 컨텐츠'

/** 칸 한 개의 폭. 넓은 폭은 몬스터파크가 208 에 서고 에픽 던전이 247 두 열이다. 중간 폭은 판이 좁아 그 폭이 상한이 되고 칸이 줄어든다. 좁은 폭은 두 열의 반 칸이다 */
type GroupFit = 'wide' | 'fluid' | 'half'

/** 칸의 줄을 모두 끝냈는가. 주간 한도로 막힌 줄도 이번 주에는 더 할 수 없어 끝낸 것이다 */
function groupDone(group: SharedContentGroupView): boolean {
  return group.items.length > 0 && group.items.every((item) => item.isComplete || item.isWeeklyLimitClosed)
}

function ItemRow({ item, portrait }: { readonly item: SharedContentItemView; readonly portrait: boolean }) {
  const struck = item.isComplete || item.isWeeklyLimitClosed
  const icon = contentIconOf(item.contentKey)
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <CropImage
        image={icon.image}
        crop={icon.crop}
        size={20}
        className={`bg-panel ${portrait ? 'rounded-[4px]' : 'rounded-[5px]'} ${struck ? 'opacity-45' : ''}`}
      />
      <span className={`min-w-0 flex-1 truncate text-xs ${struck ? 'text-text-subtle line-through' : 'text-text'}`}>{item.shortName}</span>
      {item.count === null || struck ? null : <Fraction now={item.count.now} max={item.count.max} />}
    </div>
  )
}

function groupWidthClass(group: SharedContentGroupView, fit: GroupFit): string {
  if (fit === 'half' || group.category !== 'monster_park') return 'min-w-0 flex-1'
  return fit === 'fluid' ? 'min-w-0 max-w-52 flex-1' : 'w-52 shrink-0'
}

function itemsClass(epic: boolean, fit: GroupFit): string {
  if (!epic || fit === 'half') return 'flex flex-col gap-[5px]'
  // 칸이 줄면 두 열이 110 아래로 좁아지기 전에 한 열로 내려간다.
  return fit === 'fluid' ? 'grid grid-cols-[repeat(auto-fill,minmax(max(110px,calc(50%-3px)),1fr))] gap-[5px]' : 'grid grid-cols-[repeat(2,minmax(0,247px))] gap-[5px]'
}

/** 계열 칸 하나. 몬스터파크는 폭 208 의 한 줄 목록, 에픽 던전은 두 열 격자, 그 밖의 계열은 남은 폭의 한 줄 목록이다 */
function GroupCard({ group, fit }: { readonly group: SharedContentGroupView; readonly fit: GroupFit }) {
  const done = groupDone(group)
  const epic = group.category === 'epic_dungeon'
  return (
    <div className={`flex flex-col gap-[5px] rounded-[14px] px-[11px] pt-[11px] pb-3 ${done ? 'bg-success-soft' : 'bg-field'} ${groupWidthClass(group, fit)}`}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-text">{group.label}</span>
        {done ? <ClearBadge /> : group.weeklyLimit === null ? null : <Fraction now={group.weeklyLimit.now} max={group.weeklyLimit.max} />}
      </div>
      <div className={itemsClass(epic, fit)}>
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
 * @example <SharedContentWidget mapleIds={pageItems(view.sharedContentsByMapleId, page, 3)} page={page} pageCount={pageCount} onPage={setPage} />
 */
export function SharedContentWidget({
  mapleIds,
  page,
  pageCount,
  onPage,
  className = '',
}: {
  /** 이 쪽에 놓을 메이플 ID */
  readonly mapleIds: readonly SharedMapleIdContentsView[]
  readonly page: number
  readonly pageCount: number
  readonly onPage: (page: number) => void
  readonly className?: string
}) {
  const fit: GroupFit = useFrame() === 'wide' ? 'wide' : 'fluid'
  return (
    <WidgetPanel
      title={TITLE}
      gap={13}
      className={className}
      trailing={<PageButtons page={page} pageCount={pageCount} onPage={onPage} />}
    >
      {mapleIds.map((mapleId) => (
        <MapleIdBlock key={mapleId.accountId ?? 'all'} name={mapleId.name}>
          {mapleId.groups.map((group) => (
            <GroupCard key={group.category} group={group} fit={fit} />
          ))}
        </MapleIdBlock>
      ))}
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
                <GroupCard key={group.category} group={group} fit="half" />
              ))}
            </div>
          ))}
        </div>
      )}
    </WidgetPanel>
  )
}
