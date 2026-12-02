import type { SharedContentGroupView, SharedContentItemView, SharedMapleIdContentsView } from '@maple-routine/core/features/today/view-model'

import { contentIconOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { ClearBadge } from '../atoms/ClearBadge'
import { CropImage } from '../atoms/CropImage'
import { Fraction } from '../atoms/Fraction'
import { MapleIdBlock } from '../molecules/MapleIdBlock'
import { PageButtons } from '../molecules/PageButtons'
import { PageDots } from '../molecules/PageDots'
import { WidgetPanel } from '../molecules/WidgetPanel'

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

/** 계열 칸 하나. 몬스터파크는 폭 208 의 한 줄 목록, 에픽 던전은 두 열 격자, 그 밖의 계열은 남은 폭의 한 줄 목록이다 */
function GroupCard({ group }: { readonly group: SharedContentGroupView }) {
  const done = groupDone(group)
  const epic = group.category === 'epic_dungeon'
  return (
    <div
      className={`flex flex-col gap-[5px] rounded-[14px] px-[11px] pt-[11px] pb-3 ${done ? 'bg-success-soft' : 'bg-field'} ${
        group.category === 'monster_park' ? 'w-52 shrink-0' : 'min-w-0 flex-1'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-text">{group.label}</span>
        {done ? <ClearBadge /> : group.weeklyLimit === null ? null : <Fraction now={group.weeklyLimit.now} max={group.weeklyLimit.max} />}
      </div>
      <div className={epic ? 'grid grid-cols-[repeat(2,minmax(0,247px))] gap-[5px]' : 'flex flex-col gap-[5px]'}>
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
  return (
    <WidgetPanel
      title="계정 및 메이플 ID 공유 컨텐츠"
      gap={13}
      className={`min-h-[312px] ${className}`}
      trailing={<PageButtons page={page} pageCount={pageCount} onPage={onPage} />}
    >
      {mapleIds.map((mapleId) => (
        <MapleIdBlock key={mapleId.accountId ?? 'all'} name={mapleId.name}>
          {mapleId.groups.map((group) => (
            <GroupCard key={group.category} group={group} />
          ))}
        </MapleIdBlock>
      ))}
      {/* 한 쪽뿐이면 점이 없다. 빈 칸을 남기면 칸 사이 간격이 한 번 더 붙어 판이 길어진다 */}
      <PageDots className="mt-auto" count={pageCount} current={page} />
    </WidgetPanel>
  )
}
