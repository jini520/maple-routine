import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { dailyContentStatus, weeklyContentStatus } from '@maple-routine/core/features/content-scheduler/content-status'
import type { ScheduledContent } from '@maple-routine/core/features/content-scheduler/content-groups'
import { AlertTriangle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { IconBadge } from '../atoms/IconBadge'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { CharacterFace } from '../molecules/CharacterFace'
import { ContentRow } from '../molecules/ContentRow'

/** 이만큼 넘는 묶음이 있으면 카드가 두 열을 차지하고 줄을 두 열로 세운다. 한 열로 두면 카드 하나가 화면 아래로 길게 늘어진다 */
const WIDE_GROUP_SIZE = 6
const ROW_HEIGHT = 56
const ROW_GAP = 6

/**
 * 카드가 차지할 열 수. 묶음 가운데 줄이 여섯 이상인 것이 있으면 두 열이다.
 *
 * @example contentCardSpan(list)
 */
export function contentCardSpan(list: ContentList | null): 1 | 2 {
  return list !== null && list.groups.some((group) => group.items.length >= WIDE_GROUP_SIZE) ? 2 : 1
}

/** 두 열로 세울 때 첫 열에 둘 줄 수. 위에서 아래로 읽고 다음 열로 넘어가서 첫 열이 하나 더 길다 */
function splitColumns<T>(items: readonly T[], columns: number): T[][] {
  if (columns === 1) return [[...items]]
  const first = Math.ceil(items.length / 2)
  return [items.slice(0, first), items.slice(first)]
}

/**
 * 재기 전의 카드 높이. 격자가 처음 그릴 때 쓰고, 그린 뒤에는 잰 높이로 바뀐다.
 *
 * @param headHeight 캐릭터 머리 44, 메이플 ID 머리 37
 */
export function estimateContentCardHeight(list: ContentList | null, span: number, headHeight: number): number {
  const padding = 16 * 2
  if (list === null || list.groups.length === 0) return padding + headHeight + 13 + 72
  const groups = list.groups.map((group) => {
    const rows = Math.ceil(group.items.length / (span === 2 ? 2 : 1))
    return 17 + ROW_GAP + rows * ROW_HEIGHT + (rows - 1) * ROW_GAP
  })
  return padding + headHeight + 13 + groups.reduce((sum, height) => sum + height, 0) + (groups.length - 1) * 13
}

function ContentItemRow({ item, list }: { readonly item: ScheduledContent; readonly list: ContentList }) {
  const status =
    item.section === 'daily'
      ? dailyContentStatus(item.content, list.characterLevel)
      : weeklyContentStatus(item.content, list.characterLevel, item.content.contentKey !== null && list.closedKeys.has(item.content.contentKey))
  return (
    <ContentRow
      name={status.name}
      art={status.illustrated ? contentArtOf(item.content.contentKey) : null}
      badge={status.badge}
      progress={status.progress}
    />
  )
}

/**
 * 묶음 제목 줄. 이름과 그 옆의 수(스케줄러는 `끝낸 수/센 수`, 관리는 `추적 n/m`)다.
 *
 * @example <ContentGroupHeader label="그란디스" count="6/8" />
 */
export function ContentGroupHeader({ label, count }: { readonly label: string; readonly count: string | null }) {
  return (
    <h3 className="flex items-baseline gap-1.5 pl-0.5">
      <span className="text-xs font-bold text-text">{label}</span>
      {count === null ? null : <span className="text-xs text-text-muted tabular-nums">{count}</span>}
    </h3>
  )
}

/**
 * 한 카드의 묶음 목록. 묶음마다 제목 줄과 컨텐츠 줄이고, 두 열 카드는 줄을 두 열로 세운다.
 *
 * @example <ContentGroups list={list} columns={span} />
 */
export function ContentGroups({ list, columns }: { readonly list: ContentList; readonly columns: number }) {
  return (
    <div className="flex flex-col gap-[13px]">
      {list.groups.map((group) => (
        <section key={group.category ?? 'uncategorized'} className="flex flex-col gap-1.5">
          <ContentGroupHeader label={group.label} count={group.count === null ? null : `${group.count.completed}/${group.count.total}`} />
          <div className="flex gap-2.5">
            {splitColumns(group.items, columns).map((column, index) => (
              <div key={index} className="flex min-w-0 flex-1 flex-col gap-1.5">
                {column.map((item) => (
                  <ContentItemRow key={`${item.section}:${item.content.contentKey ?? item.content.apiName}`} item={item} list={list} />
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/**
 * 카드 안의 안내. 아이콘 원 40 과 제목 · 설명을 옅은 칸에 가로로 둔다. 목록이 비었거나 캐릭터를 조회할 수 없을 때 목록 자리에 선다.
 *
 * @example <ContentCardNotice icon={ListChecks} title="추적할 일일 컨텐츠가 없습니다" description="컨텐츠 관리에서 매일 챙길 항목을 골라주세요" />
 */
export function ContentCardNotice({
  icon,
  tone = 'accent',
  title,
  description,
}: {
  readonly icon: LucideIcon
  readonly tone?: 'accent' | 'rise' | 'muted'
  readonly title: string
  readonly description: string
}) {
  return (
    <div className="flex items-center gap-[11px] rounded-2xl bg-field px-3.5 py-4">
      <IconBadge icon={icon} tone={tone} size={40} />
      <div className="flex min-w-0 flex-col">
        <p className="text-sm font-bold text-text">{title}</p>
        <p className="text-xs text-text-muted">{description}</p>
      </div>
    </div>
  )
}

/**
 * 넥슨이 조회하지 못하는 캐릭터의 안내. 그 캐릭터의 목록은 빈 것이 아니라 모르는 것이라 빈 안내 대신 이것이 선다. 앱과 같은 글이다.
 *
 * @example {unavailable ? <CharacterUnavailableNotice /> : <ContentGroups … />}
 */
export function CharacterUnavailableNotice() {
  return (
    <ContentCardNotice
      icon={AlertTriangle}
      tone="rise"
      title="이 캐릭터는 조회할 수 없습니다"
      description="넥슨 API가 이 캐릭터를 더 이상 조회하지 못합니다. 캐릭터 관리에서 추적을 해제하거나 다른 캐릭터로 바꿔주세요."
    />
  )
}

/** 카드 머리. 일일 · 주간은 캐릭터, 공유는 메이플 ID 다 */
export type ContentCardHeadView =
  | {
      readonly kind: 'character'
      readonly name: string
      readonly level: number | null
      readonly imageUrl: string | null
      readonly worldKey: string | null
      readonly unavailable: boolean
    }
  | { readonly kind: 'mapleId'; readonly name: string; readonly members: readonly string[] }

/** 캐릭터 카드의 머리. 얼굴 44 와 월드 · 이름, 아래에 레벨이다 */
export function CharacterCardHead({
  name,
  level,
  imageUrl,
  worldKey,
  unavailable,
}: {
  readonly name: string
  readonly level: number | null
  readonly imageUrl: string | null
  readonly worldKey: string | null
  readonly unavailable: boolean
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <CharacterFace imageUrl={imageUrl} name={name} size={44} overFrame mirrored unavailable={unavailable} />
      <div className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-[3px]">
          <WorldEmblem worldKey={worldKey} height={15} width={14} />
          <span className="truncate text-sm font-bold text-text">{name}</span>
        </span>
        {level === null ? null : <span className="text-xs text-text-subtle">{`Lv.${level}`}</span>}
      </div>
    </div>
  )
}

/** 메이플 ID 카드의 머리. 별칭과 그 아래 `캐릭터 n명 · 이름들` 이다 */
export function MapleIdCardHead({ name, members }: { readonly name: string; readonly members: readonly string[] }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate text-sm font-bold text-text">{name}</span>
      <span className="truncate text-xs text-text-subtle">{`캐릭터 ${members.length}명 · ${members.join(', ')}`}</span>
    </div>
  )
}

/**
 * 컨텐츠 스케줄러의 카드 하나. 캐릭터나 메이플 ID 의 머리, 오른쪽 위 `컨텐츠 관리`, 그 아래 묶음 목록이나 안내다.
 *
 * `컨텐츠 관리` 는 수동 추적에서만 선다. 자동 추적은 게임의 스케줄러 등록을 그대로 보여 고를 것이 없다.
 *
 * @example <ContentScheduleCard head={<CharacterCardHead … />} onManage={manual ? open : undefined}><ContentGroups … /></ContentScheduleCard>
 */
export function ContentScheduleCard({
  head,
  onManage,
  children,
}: {
  readonly head: ReactNode
  readonly onManage?: () => void
  readonly children: ReactNode
}) {
  return (
    <article className="flex flex-col gap-[13px] rounded-[24px] bg-panel p-4">
      <div className="flex min-h-[37px] items-center gap-2.5">
        <div className="min-w-0 flex-1">{head}</div>
        {onManage === undefined ? null : (
          <button
            type="button"
            onClick={onManage}
            className="shrink-0 rounded-full px-[11px] py-1.5 text-xs font-bold text-text-muted hover:bg-hover hover:text-text"
          >
            컨텐츠 관리
          </button>
        )}
      </div>
      {children}
    </article>
  )
}
