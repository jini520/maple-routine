import { AlertTriangle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { IconBadge } from '../atoms/IconBadge'
import { WorldEmblem } from '../atoms/WorldEmblem'
import { CharacterFace } from '../molecules/CharacterFace'

/**
 * 묶음 제목 줄. 이름과 그 옆의 수(스케줄러는 `끝낸 수/센 수`, 관리는 `추적 n/m`)이고, 끝에 배지를 둘 수 있다.
 *
 * @example <GroupHeader label="그란디스" count="6/8" />
 */
export function GroupHeader({
  label,
  count,
  trailing = null,
}: {
  readonly label: string
  readonly count: string | null
  /** 줄 끝의 배지. 보스 스케줄러 `주간` 의 시즌 배지다 */
  readonly trailing?: ReactNode
}) {
  return (
    <h3 className="flex items-center gap-1.5 pl-0.5">
      <span className="text-xs font-bold text-text">{label}</span>
      {count === null ? null : <span className="text-xs text-text-muted tabular-nums">{count}</span>}
      {trailing === null ? null : <span className="ml-auto">{trailing}</span>}
    </h3>
  )
}

/**
 * 카드 안의 안내. 아이콘 원 40 과 제목 · 설명을 옅은 칸에 가로로 둔다. 목록이 비었거나 캐릭터를 조회할 수 없을 때 목록 자리에 선다.
 *
 * @example <CardNotice icon={ListChecks} title="추적할 일일 컨텐츠가 없습니다" description="컨텐츠 관리에서 매일 챙길 항목을 골라주세요" />
 */
export function CardNotice({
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
    <CardNotice
      icon={AlertTriangle}
      tone="rise"
      title="이 캐릭터는 조회할 수 없습니다"
      description="넥슨 API가 이 캐릭터를 더 이상 조회하지 못합니다. 캐릭터 관리에서 추적을 해제하거나 다른 캐릭터로 바꿔주세요."
    />
  )
}

/** 캐릭터 카드 머리의 값 */
export interface CharacterCardHeadView {
  readonly name: string
  readonly level: number | null
  readonly imageUrl: string | null
  readonly worldKey: string | null
  readonly unavailable: boolean
}

/** 캐릭터 카드의 머리. 얼굴 44 와 월드 · 이름, 아래에 레벨이다 */
export function CharacterCardHead({
  name,
  level,
  imageUrl,
  worldKey,
  unavailable,
}: CharacterCardHeadView) {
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

/**
 * 판 오른쪽의 묶음 줄. 묶음을 가로로 놓고, 남은 폭에 들지 않는 묶음은 다음 줄로 내린다. 가로로 넘기면 마우스 휠로 볼 수 없고 오른쪽
 * 묶음이 잘려 보인다.
 *
 * @example <TileGroups>{groups.map((group) => <TileGroup … />)}</TileGroups>
 */
export function TileGroups({ children }: { readonly children: ReactNode }) {
  return <div className="flex flex-wrap gap-x-5 gap-y-3">{children}</div>
}

/** 묶음 자리 1016 에 한 줄로 드는 타일 수. 136 × 7 과 사이 8 × 6 이 1000 이고, 8개는 1144 라 넘친다 */
const ONE_ROW_TILES = 7

/**
 * 묶음 하나. 제목 줄 아래 타일을 7개까지는 한 줄로, 8개부터는 두 줄로 놓는다. 두 줄은 왼쪽에서 오른쪽으로 채우고 다음 줄로 넘어가서,
 * 열 수는 타일 수의 절반을 올린 값이고 홀수면 첫 줄이 하나 길다.
 *
 * @example <TileGroup label="그란디스" count="6/8" tiles={items.map((item) => <ScheduleTile … />)} />
 */
export function TileGroup({
  label,
  count,
  trailing = null,
  tiles,
}: {
  readonly label: string
  readonly count: string | null
  readonly trailing?: ReactNode
  readonly tiles: readonly ReactNode[]
}) {
  return (
    <section className="flex shrink-0 flex-col gap-1.5">
      <GroupHeader label={label} count={count} trailing={trailing} />
      <div className="grid auto-rows-[74px] gap-2" style={{ gridTemplateColumns: `repeat(${columnsOf(tiles.length)}, 136px)` }}>
        {tiles}
      </div>
    </section>
  )
}

function columnsOf(count: number): number {
  return count <= ONE_ROW_TILES ? Math.max(1, count) : Math.ceil(count / 2)
}

/**
 * 스케줄러 페이지(컨텐츠 · 보스)의 가로 한 줄 판 하나. 왼쪽 136 칸에 캐릭터나 메이플 ID 의 머리와 그 아래 관리 버튼을 두고, 오른쪽에
 * 묶음 줄이나 안내를 둔다.
 *
 * 관리 버튼은 `onManage` 를 줄 때만 선다. 컨텐츠 스케줄러는 수동 추적에서만 준다. 자동 추적은 게임의 스케줄러 등록을 그대로 보여 고를 것이
 * 없다. 보스 스케줄러는 두 모드 모두 준다. 자동 모드에서도 보스 관리는 파티 인원을 정하는 곳이다.
 *
 * @example <ScheduleCard head={<CharacterCardHead … />} manageLabel="컨텐츠 관리" onManage={manual ? open : undefined}><ContentGroups … /></ScheduleCard>
 */
export function ScheduleCard({
  head,
  manageLabel,
  onManage,
  children,
}: {
  readonly head: ReactNode
  readonly manageLabel: string
  readonly onManage?: () => void
  readonly children: ReactNode
}) {
  return (
    <article className="flex items-start gap-4 rounded-[24px] bg-panel p-4">
      <div className="flex w-[136px] shrink-0 flex-col items-start gap-3 pt-1">
        <div className="w-full min-w-0">{head}</div>
        {onManage === undefined ? null : (
          <button
            type="button"
            onClick={onManage}
            className="-ml-[11px] rounded-full px-[11px] py-1.5 text-xs font-bold text-text-muted hover:bg-hover hover:text-text"
          >
            {manageLabel}
          </button>
        )}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </article>
  )
}
