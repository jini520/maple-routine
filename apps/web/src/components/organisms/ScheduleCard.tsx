'use client'

import { AlertTriangle, type LucideIcon } from 'lucide-react'
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

import { useFrame } from '../../frame/use-frame'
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
 * 묶음이 잘려 보인다. 좁은 폭에서는 위아래로 쌓는다.
 *
 * @example <TileGroups>{groups.map((group) => <TileGroup … />)}</TileGroups>
 */
export function TileGroups({ children }: { readonly children: ReactNode }) {
  return <div className="flex flex-wrap gap-x-5 gap-y-3 phone:gap-y-4">{children}</div>
}

/** 타일 폭과 사이. 한 줄에 드는 타일 수를 셀 때 쓴다 */
const TILE_W = 136
const TILE_GAP = 8
/** 판 안쪽 여백 16 둘 */
const BOARD_PADDING = 32
/** 왼쪽 머리 칸 136 과 묶음 사이 16 */
const SIDE_HEAD = 152
/** 머리를 왼쪽에 두는 가장 좁은 판 폭. 창 폭 800 에서 본문 양옆 24 를 뺀 값이다 */
const SIDE_HEAD_MIN_BOARD = 752
/** 판 폭을 재기 전의 폭. 넓은 폭 본문 1200 이다 */
const WIDE_BOARD = 1200

/** 판의 짜임. 머리가 왼쪽 136 칸(`side`)인지 판 맨 위 한 줄(`top`)인지와, 묶음 한 줄에 드는 타일 수다 */
export interface BoardLayout {
  readonly head: 'side' | 'top'
  readonly tilesPerRow: number
}

/**
 * 판 폭으로 정한 판의 짜임. 머리는 판 폭 752 부터 왼쪽이다. 한 줄에 드는 타일 수는 판 폭에서 안쪽 여백과 왼쪽 머리를 뺀 묶음 자리로 센다.
 * 재기 전(`null`)에는 넓은 폭 본문 1200 의 짜임이라 머리가 왼쪽이고 일곱이 든다.
 *
 * @example boardLayoutOf(772) // { head: 'side', tilesPerRow: 4 }
 */
export function boardLayoutOf(boardWidth: number | null): BoardLayout {
  const width = boardWidth ?? WIDE_BOARD
  const head = width >= SIDE_HEAD_MIN_BOARD ? 'side' : 'top'
  const space = width - BOARD_PADDING - (head === 'side' ? SIDE_HEAD : 0)
  return { head, tilesPerRow: Math.max(1, Math.floor((space + TILE_GAP) / (TILE_W + TILE_GAP))) }
}

/**
 * 묶음의 열 수. 한 줄에 다 들면 타일 수이고, 넘치면 줄 수(타일 수를 한 줄에 드는 수로 나눠 올린 값)로 나눠 올린 값이다. 왼쪽에서
 * 오른쪽으로 채우고 다음 줄로 넘어가므로 나머지가 있으면 앞 줄이 길다.
 *
 * @example columnsOf(8, 7) // 4
 */
export function columnsOf(count: number, tilesPerRow: number): number {
  if (count <= tilesPerRow) return Math.max(1, count)
  return Math.ceil(count / Math.ceil(count / tilesPerRow))
}

/** 판이 잰 한 줄 타일 수. 판 밖의 묶음은 넓은 폭의 수를 쓴다 */
const TilesPerRowContext = createContext(boardLayoutOf(null).tilesPerRow)

/**
 * 묶음 하나. 제목 줄 아래 타일을 판의 묶음 자리에 드는 만큼 한 줄로 놓고, 넘치면 줄을 늘린다(`columnsOf`). 좁은 폭에서는
 * 앱 폰처럼 화면 폭을 채워 한 줄에 둘씩 놓는다.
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
  const tilesPerRow = useContext(TilesPerRowContext)
  if (useFrame() === 'phone') {
    return (
      <section className="flex w-full flex-col gap-2">
        <GroupHeader label={label} count={count} trailing={trailing} />
        <div className="grid auto-rows-[74px] grid-cols-2 gap-2">{tiles}</div>
      </section>
    )
  }
  return (
    <section className="flex shrink-0 flex-col gap-1.5">
      <GroupHeader label={label} count={count} trailing={trailing} />
      <div className="grid auto-rows-[74px] gap-2" style={{ gridTemplateColumns: `repeat(${columnsOf(tiles.length, tilesPerRow)}, 136px)` }}>
        {tiles}
      </div>
    </section>
  )
}

/** 판의 폭. 재기 전에는 `null` 이다. 0 은 페이지가 가려진 동안의 폭이라 세지 않고 전의 폭을 둔다 */
function useBoardWidth(board: RefObject<HTMLElement | null>): number | null {
  const [width, setWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const element = board.current
    if (element === null) return
    const measure = () => {
      const measured = element.getBoundingClientRect().width
      if (measured > 0) setWidth(measured)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [board])
  return width
}

/**
 * 스케줄러 페이지(컨텐츠 · 보스)의 가로 한 줄 판 하나. 왼쪽 136 칸에 캐릭터나 메이플 ID 의 머리와 그 아래 관리 버튼을 두고, 오른쪽에
 * 묶음 줄이나 안내를 둔다. 판 폭이 752 보다 좁으면(창 폭 800 미만) 머리와 관리 버튼을 판 맨 위 한 줄에 두고 그 아래에 묶음을 판 폭
 * 가득 놓는다. 묶음 한 줄의 타일 수도 판 폭으로 센다(`boardLayoutOf`).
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
  const board = useRef<HTMLElement>(null)
  const layout = boardLayoutOf(useBoardWidth(board))
  if (layout.head === 'top') {
    return (
      <article ref={board} className="flex flex-col gap-3 rounded-[24px] bg-panel p-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">{head}</div>
          {onManage === undefined ? null : (
            <button
              type="button"
              onClick={onManage}
              className="shrink-0 rounded-full px-[11px] py-1.5 text-xs font-semibold text-text-muted hover:bg-hover hover:text-text"
            >
              {manageLabel}
            </button>
          )}
        </div>
        <TilesPerRowContext.Provider value={layout.tilesPerRow}>
          <div className="min-w-0">{children}</div>
        </TilesPerRowContext.Provider>
      </article>
    )
  }
  return (
    <article ref={board} className="flex items-start gap-4 rounded-[24px] bg-panel p-4">
      <div className="flex w-[136px] shrink-0 flex-col items-start gap-3 pt-1">
        <div className="w-full min-w-0">{head}</div>
        {onManage === undefined ? null : (
          <button
            type="button"
            onClick={onManage}
            className="-ml-[11px] rounded-full px-[11px] py-1.5 text-xs font-semibold text-text-muted hover:bg-hover hover:text-text"
          >
            {manageLabel}
          </button>
        )}
      </div>
      <TilesPerRowContext.Provider value={layout.tilesPerRow}>
        <div className="min-w-0 flex-1">{children}</div>
      </TilesPerRowContext.Provider>
    </article>
  )
}
